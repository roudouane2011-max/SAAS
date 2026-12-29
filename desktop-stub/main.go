// EL GOLEA — generic personal desktop stub (one small .exe for every
// program). The store appends an encrypted payload to the end of the
// downloaded copy:
//
//	[ stub .exe bytes ][ encrypted payload ][ "ELGOLEA1" ][ uint32 BE payload length ]
//
// On run the stub reads that trailer, hashes its own file, fingerprints
// the device, and claims the payload at
// https://elgoleadevl.com/api/storefront/installer/claim. The server
// answers with the customer/program identity and a mode:
//
//   - shell: install a stripped copy of itself (payload removed) into
//     %LOCALAPPDATA%\ELGOLEA\<programId> with Desktop + Start-Menu
//     shortcuts, an uninstall entry, and open launchUrl in an Edge app
//     window with a dedicated profile. Later shortcut launches (--app)
//     read config.json beside the exe and open directly — no re-claim,
//     no payload left on disk.
//   - full: download installerUrl to a temp file, verify its SHA-256,
//     write the identity-only provisioning.json (0600) into
//     %LOCALAPPDATA%\ELGOLEA\<programId> so the local program opens
//     directly with the customer's data (no login/register page), run
//     the installer and wait, show/save localActivationKey. The cloud
//     window is NOT opened after a full install.
//
// Without a payload it only explains (in Arabic) that the personal
// installer is downloaded from the elgoleadevl.com store.
// Flags: --app, --uninstall, --version.
package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"strings"
	"time"
)

const (
	stubVersion  = "1.2.0"
	claimURL     = "https://elgoleadevl.com/api/storefront/installer/claim"
	storeURL     = "https://elgoleadevl.com"
	trailerMagic = "ELGOLEA1"
	trailerLen   = 12 // 8 magic + 4 uint32 big-endian payload length
	maxPayload   = 1 << 20
)

type claimRequest struct {
	Payload           string `json:"payload"`
	FileSHA256        string `json:"fileSha256"`
	DeviceFingerprint string `json:"deviceFingerprint"`
	DeviceLabel       string `json:"deviceLabel"`
}

type claimResponse struct {
	OK                 bool            `json:"ok"`
	CustomerName       string          `json:"customerName"`
	ProgramID          string          `json:"programId"`
	ProgramName        string          `json:"programName"`
	ProgramNameAr      string          `json:"programNameAr"`
	Mode               string          `json:"mode"` // "shell" | "full"
	LaunchURL          string          `json:"launchUrl"`
	InstallerURL       string          `json:"installerUrl"`
	FileName           string          `json:"fileName"`
	InstallerSHA256    string          `json:"installerSha256"`
	InstallerSizeBytes int64           `json:"installerSizeBytes"`
	LocalActivationKey string          `json:"localActivationKey"`
	LicenseEndsAt      string          `json:"licenseEndsAt"`
	Provisioning       *provisioning   `json:"provisioning"`
	MessageAr          string          `json:"messageAr"`
	Message            string          `json:"message"`
	ErrorRaw           json.RawMessage `json:"error"`
}

// provisioning is the frozen direct-entry identity contract (v1) the
// claim response carries for the LOCAL program: identity only, never a
// secret or password. Nullable fields stay null in provisioning.json.
type provisioning struct {
	V             int     `json:"v"`
	ProgramID     string  `json:"programId"`
	CustomerName  string  `json:"customerName"`
	OwnerName     string  `json:"ownerName"`
	Email         *string `json:"email"`
	Phone         *string `json:"phone"`
	StoreName     string  `json:"storeName"`
	LicenseEndsAt *string `json:"licenseEndsAt"`
	LicenseKind   string  `json:"licenseKind"` // "trial" | "paid" | "founder"
	IssuedAt      string  `json:"issuedAt"`
}

// serverMessage extracts the server's (Arabic) error message from the
// shapes {messageAr}, {message}, {error:"..."} or {error:{messageAr|message}}.
func (r *claimResponse) serverMessage() string {
	if r.MessageAr != "" {
		return r.MessageAr
	}
	if r.Message != "" {
		return r.Message
	}
	if len(r.ErrorRaw) > 0 {
		var s string
		if json.Unmarshal(r.ErrorRaw, &s) == nil && s != "" {
			return s
		}
		var obj struct {
			MessageAr string `json:"messageAr"`
			Message   string `json:"message"`
		}
		if json.Unmarshal(r.ErrorRaw, &obj) == nil {
			if obj.MessageAr != "" {
				return obj.MessageAr
			}
			return obj.Message
		}
	}
	return ""
}

// installedConfig is saved as config.json in the install dir so shortcut
// launches and --uninstall work without the payload (which is stripped
// from the installed copy and never stored).
type installedConfig struct {
	ProgramID     string `json:"programId"`
	ProgramName   string `json:"programName"`
	ProgramNameAr string `json:"programNameAr"`
	CustomerName  string `json:"customerName,omitempty"`
	Mode          string `json:"mode"`
	LaunchURL     string `json:"launchUrl,omitempty"`
	ExeName       string `json:"exeName,omitempty"`
	ShortcutName  string `json:"shortcutName,omitempty"`
	LicenseEndsAt string `json:"licenseEndsAt,omitempty"`
	FileSHA256    string `json:"fileSha256,omitempty"` // of the downloaded personal copy
	Version       string `json:"version"`
	InstalledAt   string `json:"installedAt"`
}

func (c *installedConfig) displayAr() string {
	if c.ProgramNameAr != "" {
		return c.ProgramNameAr
	}
	if c.ProgramName != "" {
		return c.ProgramName
	}
	return c.ProgramID
}

// prog is the live Arabic progress window for the claim/install flow;
// nil outside it. fail() and the final message boxes close it first so
// no stage window ever lingers behind a result dialog.
var prog *progressWindow

func percentText(percent int) string {
	if percent < 0 {
		percent = 0
	}
	if percent > 100 {
		percent = 100
	}
	return fmt.Sprintf("%d%%", percent)
}

func formatMB(bytes int64) string {
	return fmt.Sprintf("%.1f MB", float64(bytes)/(1024*1024))
}

// downloadStageText renders the download stage with percent and sizes.
func downloadStageText(programAr string, done, total int64) (string, int) {
	if total <= 0 {
		return fmt.Sprintf("جارٍ تنزيل مثبّت %s الأصلي… %s", programAr, formatMB(done)), 0
	}
	percent := int(done * 100 / total)
	if percent > 100 {
		percent = 100
	}
	return fmt.Sprintf("جارٍ تنزيل مثبّت %s الأصلي… %s من %s",
		programAr, formatMB(done), formatMB(total)), percent
}

type countingReader struct {
	r        io.Reader
	done     int64
	total    int64
	lastSent int
	onTick   func(done, total int64)
}

func (c *countingReader) Read(buf []byte) (int, error) {
	n, err := c.r.Read(buf)
	if n > 0 {
		c.done += int64(n)
		percent := 0
		if c.total > 0 {
			percent = int(c.done * 100 / c.total)
		}
		if c.onTick != nil && percent != c.lastSent {
			c.lastSent = percent
			c.onTick(c.done, c.total)
		}
	}
	return n, err
}

func main() {
	has := func(flag string) bool {
		for _, a := range os.Args[1:] {
			if a == flag {
				return true
			}
		}
		return false
	}
	self, _ := os.Executable()

	switch {
	case has("--version"):
		text := fmt.Sprintf("مثبّت EL GOLEA الشخصي — الإصدار %s\nالمتجر: %s", stubVersion, storeURL)
		fmt.Println(text)
		messageBox("EL GOLEA — المثبّت", text, mbOK|mbInfo)
	case has("--uninstall"):
		uninstallFlow(self)
	case has("--app"):
		cfg, dir, ok := loadConfigBeside(self)
		if !ok || cfg.LaunchURL == "" {
			messageBox("EL GOLEA",
				"تعذّر العثور على بيانات هذا البرنامج على الجهاز.\nأعد تنزيل مثبّتك الشخصي من متجر EL GOLEA:\n"+storeURL,
				mbOK|mbError)
			os.Exit(1)
		}
		openLaunch(dir, cfg)
	default:
		// Double-clicking the installed shell copy opens the program.
		if cfg, dir, ok := loadConfigBeside(self); ok && cfg.Mode == "shell" && cfg.LaunchURL != "" {
			openLaunch(dir, cfg)
			return
		}
		claimFlow(self)
	}
}

// parsePayload splits raw into the base exe length and the appended
// encrypted payload. found=false means no trailer (generic stub).
func parsePayload(raw []byte) (payload []byte, baseLen int, found bool, err error) {
	if len(raw) < trailerLen {
		return nil, len(raw), false, nil
	}
	trailer := raw[len(raw)-trailerLen:]
	if string(trailer[:8]) != trailerMagic {
		return nil, len(raw), false, nil
	}
	n := binary.BigEndian.Uint32(trailer[8:])
	if n == 0 || n > maxPayload || int(n) > len(raw)-trailerLen {
		return nil, 0, true, fmt.Errorf("حمولة المثبّت تالفة (طول غير صالح)")
	}
	baseLen = len(raw) - trailerLen - int(n)
	return raw[baseLen : baseLen+int(n)], baseLen, true, nil
}

func claimFlow(self string) {
	raw, err := os.ReadFile(self)
	if err != nil {
		fail("تعذّرت قراءة ملف المثبّت: " + err.Error())
		return
	}
	payload, baseLen, found, err := parsePayload(raw)
	if err != nil {
		fail(err.Error() + ".\nأعد تنزيل مثبّتك الشخصي من المتجر:\n" + storeURL)
		return
	}
	if !found {
		messageBox("EL GOLEA — المثبّت",
			"هذا مثبّت عام لا يحتوي على بيانات تفعيل شخصية.\n\nنزّل مثبّتك الشخصي من متجر EL GOLEA:\n"+storeURL+"\n\nسيصلك ملف مخصص باسمك لبرنامجك، شغّله وسيتم التسطيب والدخول مباشرة.",
			mbOK|mbInfo)
		return
	}

	// Immediate visible progress: never a silent window while the
	// claim and the real installer download run.
	prog = startProgress("EL GOLEA — المثبّت الشخصي")
	prog.setWorking("جارٍ التحقق من المثبّت الشخصي وبيانات برنامجك…")

	fileSum := sha256.Sum256(raw)
	fileSHA := hex.EncodeToString(fileSum[:])
	hostname, _ := os.Hostname()

	resp, err := claim(claimRequest{
		Payload:           base64.StdEncoding.EncodeToString(payload),
		FileSHA256:        fileSHA,
		DeviceFingerprint: deviceFingerprint(hostname),
		DeviceLabel:       hostname,
	})
	if err != nil {
		fail(err.Error())
		return
	}
	if err := validateClaim(resp); err != nil {
		fail(err.Error())
		return
	}

	customer := resp.CustomerName
	if customer == "" {
		customer = "—"
	}
	programAr := resp.ProgramNameAr
	if programAr == "" {
		programAr = resp.ProgramName
	}
	if programAr == "" {
		programAr = resp.ProgramID
	}
	prog.setTitle("EL GOLEA — " + programAr)
	prog.setWorking("بانتظار موافقتك على التسطيب…")
	consent := messageBox("EL GOLEA — "+programAr,
		fmt.Sprintf("هذا المثبت مخصص باسم %s لبرنامج %s — تسطيب ودخول مباشر؟", customer, programAr),
		mbYesNo|mbInfo)
	if !consent {
		prog.close()
		return
	}

	cfg := &installedConfig{
		ProgramID:     resp.ProgramID,
		ProgramName:   resp.ProgramName,
		ProgramNameAr: programAr,
		CustomerName:  resp.CustomerName,
		Mode:          resp.Mode,
		LaunchURL:     resp.LaunchURL,
		LicenseEndsAt: resp.LicenseEndsAt,
		FileSHA256:    fileSHA,
		Version:       stubVersion,
		InstalledAt:   time.Now().Format(time.RFC3339),
	}

	switch resp.Mode {
	case "shell":
		installShell(raw[:baseLen], cfg)
	case "full":
		installFull(resp, cfg)
	default:
		fail("وضع تثبيت غير معروف أرسله الخادم: " + resp.Mode)
	}
}

func claim(req claimRequest) (*claimResponse, error) {
	body, _ := json.Marshal(req)
	httpReq, err := http.NewRequest(http.MethodPost, claimURL, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")
	httpReq.Header.Set("User-Agent", "ELGOLEA-Stub/"+stubVersion)

	client := &http.Client{Timeout: 60 * time.Second}
	httpResp, err := client.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("تعذّر الاتصال بخادم EL GOLEA. تحقق من الإنترنت ثم أعد المحاولة.\n(%s)", err.Error())
	}
	defer httpResp.Body.Close()
	rawBody, _ := io.ReadAll(io.LimitReader(httpResp.Body, 1<<20))

	var resp claimResponse
	if json.Unmarshal(rawBody, &resp) != nil {
		return nil, fmt.Errorf("رد غير مفهوم من الخادم (HTTP %d). أعد المحاولة لاحقًا.", httpResp.StatusCode)
	}
	if httpResp.StatusCode < 200 || httpResp.StatusCode >= 300 || !resp.OK {
		if msg := resp.serverMessage(); msg != "" {
			return nil, fmt.Errorf("%s", msg)
		}
		return nil, fmt.Errorf("رفض الخادم طلب التفعيل (HTTP %d).", httpResp.StatusCode)
	}
	return &resp, nil
}

func validateClaim(r *claimResponse) error {
	if !validProgramID(r.ProgramID) {
		return fmt.Errorf("معرّف برنامج غير صالح أرسله الخادم.")
	}
	if r.LaunchURL != "" && !isHTTPS(r.LaunchURL) {
		return fmt.Errorf("رابط تشغيل غير آمن أرسله الخادم.")
	}
	switch r.Mode {
	case "shell":
		if r.LaunchURL == "" {
			return fmt.Errorf("لم يرسل الخادم رابط تشغيل البرنامج.")
		}
	case "full":
		if !isHTTPS(r.InstallerURL) {
			return fmt.Errorf("لم يرسل الخادم رابط مثبّت صالحًا.")
		}
		if len(r.InstallerSHA256) != 64 || !isHex(r.InstallerSHA256) {
			return fmt.Errorf("لم يرسل الخادم بصمة تحقق صالحة للمثبّت، فتوقف التثبيت حمايةً لك.")
		}
	}
	return nil
}

func installShell(baseExe []byte, cfg *installedConfig) {
	prog.setStage("جارٍ تسطيب "+cfg.displayAr()+" على جهازك…", 30)
	dir := installDir(cfg.ProgramID)
	cfg.ExeName = "ELGOLEA-" + cfg.ProgramID + ".exe"
	cfg.ShortcutName = safeFileName(cfg.displayAr(), cfg.ProgramID)

	if err := os.MkdirAll(dir, 0o755); err != nil {
		fail("تعذّر إنشاء مجلد التثبيت: " + err.Error())
		return
	}
	// Installed copies carry no payload: config.json drives later launches.
	for _, name := range []string{cfg.ExeName, "uninstall.exe"} {
		if err := writeFileAtomic(filepath.Join(dir, name), baseExe, 0o755); err != nil {
			fail("تعذّر نسخ ملفات البرنامج (أغلق البرنامج إن كان مفتوحًا ثم أعد المحاولة): " + err.Error())
			return
		}
	}
	_ = os.WriteFile(filepath.Join(dir, "icon.ico"), iconICO(), 0o644)
	if err := saveConfig(dir, cfg); err != nil {
		fail("تعذّر حفظ بيانات التثبيت: " + err.Error())
		return
	}

	prog.setStage("جارٍ إنشاء اختصارات "+cfg.displayAr()+"…", 75)
	var warnings []string
	if err := createShortcuts(dir, cfg); err != nil {
		warnings = append(warnings, "تعذّر إنشاء الاختصارات: "+err.Error())
	}
	if err := registerUninstall(dir, cfg); err != nil {
		warnings = append(warnings, "تعذّر تسجيل إلغاء التثبيت في ويندوز: "+err.Error())
	}

	text := "تم تثبيت " + cfg.displayAr() + " بنجاح.\nستجد أيقونته على سطح المكتب وفي قائمة ابدأ.\n\nسيُفتح البرنامج الآن."
	if len(warnings) > 0 {
		text += "\n\nتنبيه:\n" + strings.Join(warnings, "\n")
	}
	prog.setStage("اكتمل التسطيب، جارٍ فتح "+cfg.displayAr()+"…", 100)
	prog.close()
	messageBox("EL GOLEA — "+cfg.displayAr(), text, mbOK|mbInfo)
	openLaunch(dir, cfg)
}

func installFull(resp *claimResponse, cfg *installedConfig) {
	dir := installDir(cfg.ProgramID)
	_ = os.MkdirAll(dir, 0o755)
	cfg.ShortcutName = safeFileName(cfg.displayAr(), cfg.ProgramID)

	prog.setStage("جارٍ تنزيل مثبّت "+cfg.displayAr()+" الأصلي…", 0)
	tmpPath, err := downloadInstaller(resp, func(done, total int64) {
		stage, percent := downloadStageText(cfg.displayAr(), done, total)
		prog.setStage(stage, percent*80/100) // download fills 0..80, install/open the rest
	})
	if err != nil {
		fail(err.Error())
		return
	}
	defer os.Remove(tmpPath)

	// Direct entry: persist the customer's identity BEFORE the program
	// installer runs, so the local program's first launch opens with
	// their data instead of a login/register page. A write failure does
	// not abort the install (the claim is already consumed) — it is
	// surfaced as a warning in the final message.
	prog.setWorking("اكتمل التنزيل وتم التحقق من سلامة المثبّت. جارٍ تجهيز الدخول المباشر بمعلوماتك…")
	provisionWarning := ""
	if err := writeProvisioning(dir, resp); err != nil {
		provisionWarning = "تعذّر حفظ بيانات الدخول المباشر (" + err.Error() +
			") — قد يطلب البرنامج إدخال بياناتك عند أول فتح."
	}

	prog.setWorking("جارٍ تسطيب " + cfg.displayAr() + " الآن… قد تظهر نافذة التسطيب الخاصة بالبرنامج، أكملها وسيُفتح البرنامج بعدها.")
	if err := runInstaller(tmpPath); err != nil {
		fail(err.Error())
		return
	}
	_ = saveConfig(dir, cfg)
	_ = os.WriteFile(filepath.Join(dir, "icon.ico"), iconICO(), 0o644)

	prog.setStage("اكتمل تسطيب "+cfg.displayAr()+".", 100)
	prog.close()

	// No cloud window after a full install: the local program itself
	// opens directly with the customer's provisioning data.
	directEntry := "اكتمل تثبيت " + cfg.displayAr() + " بنجاح.\n" +
		"سيفتح البرنامج المحلي مباشرة بمعلوماتك دون صفحة دخول أو تسجيل، " +
		"ويمكنك إكمال عنوان المحل وبقية بياناته من إعدادات البرنامج."
	if provisionWarning != "" {
		directEntry += "\n\nتنبيه: " + provisionWarning
	}
	if resp.LocalActivationKey != "" {
		saved := saveActivationKey(dir, cfg, resp.LocalActivationKey)
		text := directEntry + "\n\nمفتاح التفعيل المحلي لبرنامج " + cfg.displayAr() + ":\n\n" +
			resp.LocalActivationKey + "\n\n"
		if saved != "" {
			text += "حُفظ المفتاح أيضًا في ملف نصي:\n" + saved + "\n\n"
		}
		if resp.LicenseEndsAt != "" {
			text += "الترخيص صالح إلى: " + resp.LicenseEndsAt
		}
		messageBox("EL GOLEA — "+cfg.displayAr(), strings.TrimSpace(text), mbOK|mbInfo)
	} else {
		messageBox("EL GOLEA — "+cfg.displayAr(), directEntry, mbOK|mbInfo)
	}
}

// writeProvisioning stores the claim's provisioning contract as
// provisioning.json (0600) in the program's ELGOLEA dir. It refuses a
// missing/foreign contract instead of writing something the local
// program would misread as another customer's identity.
func writeProvisioning(dir string, resp *claimResponse) error {
	p := resp.Provisioning
	if p == nil {
		return fmt.Errorf("لم يرسل الخادم بيانات الدخول المباشر")
	}
	if p.V != 1 || p.ProgramID != resp.ProgramID {
		return fmt.Errorf("بيانات دخول مباشر غير مطابقة لهذا البرنامج")
	}
	switch p.LicenseKind {
	case "trial", "paid", "founder":
	default:
		return fmt.Errorf("نوع ترخيص غير معروف في بيانات الدخول المباشر")
	}
	raw, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	dst := filepath.Join(dir, "provisioning.json")
	tmp := dst + ".tmp"
	_ = os.Remove(tmp)
	if err := os.WriteFile(tmp, append(raw, '\n'), 0o600); err != nil {
		return err
	}
	_ = os.Chmod(tmp, 0o600)
	_ = os.Remove(dst)
	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	_ = os.Chmod(dst, 0o600)
	return nil
}

func downloadInstaller(resp *claimResponse, onProgress func(done, total int64)) (string, error) {
	ext := strings.ToLower(filepath.Ext(safeFileName(resp.FileName, "installer.exe")))
	if ext != ".exe" && ext != ".msi" {
		ext = ".exe"
	}
	httpReq, err := http.NewRequest(http.MethodGet, resp.InstallerURL, nil)
	if err != nil {
		return "", err
	}
	httpReq.Header.Set("User-Agent", "ELGOLEA-Stub/"+stubVersion)
	client := &http.Client{Timeout: 30 * time.Minute}
	httpResp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("تعذّر تنزيل مثبّت البرنامج. تحقق من الإنترنت ثم أعد المحاولة.\n(%s)", err.Error())
	}
	defer httpResp.Body.Close()
	if httpResp.StatusCode < 200 || httpResp.StatusCode >= 300 {
		return "", fmt.Errorf("تعذّر تنزيل مثبّت البرنامج (HTTP %d).", httpResp.StatusCode)
	}

	tmp, err := os.CreateTemp("", "elgolea-installer-*"+ext)
	if err != nil {
		return "", fmt.Errorf("تعذّر إنشاء ملف مؤقت: %s", err.Error())
	}
	tmpPath := tmp.Name()

	limit := int64(2) << 30
	if resp.InstallerSizeBytes > 0 {
		limit = resp.InstallerSizeBytes + 1
	}
	hash := sha256.New()
	total := resp.InstallerSizeBytes
	if total <= 0 {
		total = httpResp.ContentLength
	}
	counter := &countingReader{r: httpResp.Body, total: total, lastSent: -1, onTick: onProgress}
	written, copyErr := io.Copy(io.MultiWriter(tmp, hash), io.LimitReader(counter, limit))
	closeErr := tmp.Close()
	if copyErr != nil || closeErr != nil {
		os.Remove(tmpPath)
		return "", fmt.Errorf("انقطع تنزيل مثبّت البرنامج. أعد المحاولة.")
	}
	if resp.InstallerSizeBytes > 0 && written != resp.InstallerSizeBytes {
		os.Remove(tmpPath)
		return "", fmt.Errorf("حجم المثبّت المنزّل لا يطابق الحجم المعلن، فتوقف التثبيت.")
	}
	if got := hex.EncodeToString(hash.Sum(nil)); !strings.EqualFold(got, resp.InstallerSHA256) {
		os.Remove(tmpPath)
		return "", fmt.Errorf("بصمة المثبّت المنزّل لا تطابق بصمة الخادم، فتوقف التثبيت حمايةً لك.")
	}
	return tmpPath, nil
}

func runInstaller(path string) error {
	var cmd *exec.Cmd
	if strings.EqualFold(filepath.Ext(path), ".msi") {
		cmd = exec.Command("msiexec.exe", "/i", path)
	} else {
		cmd = exec.Command(path)
	}
	if err := cmd.Run(); err != nil {
		code := -1
		if cmd.ProcessState != nil {
			code = cmd.ProcessState.ExitCode()
		}
		if code == 3010 { // success, reboot required
			messageBox("EL GOLEA", "اكتمل التثبيت ويحتاج الجهاز إلى إعادة تشغيل لإنهائه.", mbOK|mbWarn)
			return nil
		}
		return fmt.Errorf("لم يكتمل تثبيت البرنامج (رمز الخروج %d). أعد المحاولة أو تواصل مع الدعم.", code)
	}
	return nil
}

// saveActivationKey writes the key beside the Desktop shortcut and keeps
// a copy in the install dir. Returns the Desktop path (or install-dir
// path when the Desktop is not writable, or "" on total failure).
func saveActivationKey(dir string, cfg *installedConfig, key string) string {
	content := "EL GOLEA — مفتاح التفعيل المحلي\n" +
		"البرنامج: " + cfg.displayAr() + "\n"
	if cfg.CustomerName != "" {
		content += "باسم: " + cfg.CustomerName + "\n"
	}
	content += "\nالمفتاح:\n" + key + "\n"
	if cfg.LicenseEndsAt != "" {
		content += "\nالترخيص صالح إلى: " + cfg.LicenseEndsAt + "\n"
	}
	desktopFile := filepath.Join(desktopDir(), cfg.ShortcutName+" - مفتاح التفعيل.txt")
	_ = os.WriteFile(filepath.Join(dir, "activation-key.txt"), []byte(content), 0o600)
	if err := os.WriteFile(desktopFile, []byte(content), 0o600); err == nil {
		return desktopFile
	}
	if _, err := os.Stat(filepath.Join(dir, "activation-key.txt")); err == nil {
		return filepath.Join(dir, "activation-key.txt")
	}
	return ""
}

func openLaunch(dir string, cfg *installedConfig) {
	if err := openAppWindow(dir, cfg.LaunchURL); err != nil {
		messageBox("EL GOLEA — "+cfg.displayAr(),
			"تعذّر فتح نافذة البرنامج: "+err.Error()+"\n\nيمكنك فتح البرنامج من المتصفح:\n"+cfg.LaunchURL,
			mbOK|mbError)
	}
}

func uninstallFlow(self string) {
	cfg, dir, ok := loadConfigBeside(self)
	if !ok {
		// Run from the downloaded personal copy: match its hash against
		// the installs recorded on this device.
		if raw, err := os.ReadFile(self); err == nil {
			sum := sha256.Sum256(raw)
			cfg, dir, ok = findConfigByHash(hex.EncodeToString(sum[:]))
		}
	}
	if !ok {
		messageBox("EL GOLEA — إلغاء التثبيت",
			"لم يُعثر على تثبيت مرتبط بهذا المثبّت على هذا الجهاز.\nيمكنك إلغاء التثبيت من إعدادات ويندوز ← التطبيقات.",
			mbOK|mbInfo)
		return
	}

	text := "سيتم حذف " + cfg.displayAr() + " واختصاراته من هذا الجهاز.\n" +
		"بيانات تسجيل الدخول والعمل المحفوظة دون اتصال ستبقى في مجلد البرنامج لاستعادتها عند إعادة التثبيت."
	if cfg.Mode == "full" {
		text = "هذا يزيل بيانات المثبّت الشخصي ومفتاح التفعيل المحفوظ لبرنامج " + cfg.displayAr() + " فقط،\n" +
			"ولا يلغي تثبيت البرنامج نفسه — ألغه من إعدادات ويندوز ← التطبيقات."
	}
	if !messageBox("EL GOLEA — إلغاء التثبيت", text+"\n\nالمتابعة؟", mbYesNo|mbWarn) {
		return
	}
	removeShortcuts(cfg)
	unregisterUninstall(cfg.ProgramID)
	_ = os.Remove(filepath.Join(desktopDir(), cfg.ShortcutName+" - مفتاح التفعيل.txt"))
	scheduleSelfDelete(dir, cfg)
	messageBox("EL GOLEA", "تم إلغاء تثبيت "+cfg.displayAr()+".", mbOK|mbInfo)
}

// --- device identity -------------------------------------------------------

// deviceFingerprint is a stable per-device hash: the Windows MachineGuid
// when available, otherwise hostname+username. The raw identifiers never
// leave the device.
func deviceFingerprint(hostname string) string {
	seed := machineGUID()
	if seed == "" {
		username := os.Getenv("USERNAME")
		if u, err := user.Current(); err == nil && u.Username != "" {
			username = u.Username
		}
		seed = hostname + "|" + username
	}
	sum := sha256.Sum256([]byte("elgolea-device:" + seed))
	return hex.EncodeToString(sum[:])
}

// --- paths & config --------------------------------------------------------

func installDir(programID string) string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		home, _ := os.UserHomeDir()
		base = filepath.Join(home, "AppData", "Local")
	}
	return filepath.Join(base, "ELGOLEA", programID)
}

func elgoleaRoot() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		home, _ := os.UserHomeDir()
		base = filepath.Join(home, "AppData", "Local")
	}
	return filepath.Join(base, "ELGOLEA")
}

func saveConfig(dir string, cfg *installedConfig) error {
	raw, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(dir, "config.json"), raw, 0o644)
}

func loadConfig(dir string) (*installedConfig, bool) {
	raw, err := os.ReadFile(filepath.Join(dir, "config.json"))
	if err != nil {
		return nil, false
	}
	var cfg installedConfig
	if json.Unmarshal(raw, &cfg) != nil || !validProgramID(cfg.ProgramID) {
		return nil, false
	}
	return &cfg, true
}

func loadConfigBeside(self string) (*installedConfig, string, bool) {
	if self == "" {
		return nil, "", false
	}
	dir := filepath.Dir(self)
	cfg, ok := loadConfig(dir)
	return cfg, dir, ok
}

func findConfigByHash(fileSHA string) (*installedConfig, string, bool) {
	entries, err := os.ReadDir(elgoleaRoot())
	if err != nil {
		return nil, "", false
	}
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		dir := filepath.Join(elgoleaRoot(), e.Name())
		if cfg, ok := loadConfig(dir); ok && cfg.FileSHA256 == fileSHA {
			return cfg, dir, true
		}
	}
	return nil, "", false
}

func writeFileAtomic(dst string, raw []byte, perm os.FileMode) error {
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	tmp := dst + ".tmp"
	if err := os.WriteFile(tmp, raw, perm); err != nil {
		return err
	}
	_ = os.Remove(dst)
	if err := os.Rename(tmp, dst); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

// --- validation helpers ----------------------------------------------------

func validProgramID(id string) bool {
	if id == "" || len(id) > 64 || id == "." || id == ".." || strings.HasPrefix(id, ".") {
		return false
	}
	for _, r := range id {
		ok := r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' ||
			r == '-' || r == '_' || r == '.'
		if !ok {
			return false
		}
	}
	return true
}

func safeFileName(name, fallback string) string {
	var b strings.Builder
	for _, r := range name {
		if strings.ContainsRune(`<>:"/\|?*`, r) || r < 0x20 {
			b.WriteRune('-')
		} else {
			b.WriteRune(r)
		}
	}
	out := strings.Trim(b.String(), " .")
	if runes := []rune(out); len(runes) > 80 {
		out = strings.Trim(string(runes[:80]), " .")
	}
	if out == "" {
		return fallback
	}
	return out
}

func isHTTPS(raw string) bool {
	u, err := url.Parse(raw)
	return err == nil && u.Scheme == "https" && u.Host != ""
}

func isHex(s string) bool {
	_, err := hex.DecodeString(s)
	return err == nil
}

func fail(text string) {
	prog.close()
	messageBox("EL GOLEA — المثبّت", text, mbOK|mbError)
	os.Exit(1)
}
