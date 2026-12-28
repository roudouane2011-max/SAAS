//go:build windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

const (
	mbOK    = 0x00000000
	mbYesNo = 0x00000004
	mbError = 0x00000010
	mbWarn  = 0x00000030
	mbInfo  = 0x00000040
	idYes   = 6
	idOK    = 1
	// Arabic text reads right-to-left in the native dialog.
	mbRTL = 0x00100000 // MB_RTLREADING
)

const (
	hkeyCurrentUser  = uintptr(0x80000001)
	hkeyLocalMachine = uintptr(0x80000002)
	keyRead          = 0x00020019
	keyWrite         = 0x00020006
	keyWow64_64      = 0x00000100
	regSZ            = 1
	regDWORD         = 4
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	advapi32 = syscall.NewLazyDLL("advapi32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	ole32    = syscall.NewLazyDLL("ole32.dll")

	procMessageBoxW          = user32.NewProc("MessageBoxW")
	procRegCreateKeyExW      = advapi32.NewProc("RegCreateKeyExW")
	procRegOpenKeyExW        = advapi32.NewProc("RegOpenKeyExW")
	procRegQueryValueExW     = advapi32.NewProc("RegQueryValueExW")
	procRegSetValueExW       = advapi32.NewProc("RegSetValueExW")
	procRegCloseKey          = advapi32.NewProc("RegCloseKey")
	procRegDeleteTreeW       = advapi32.NewProc("RegDeleteTreeW")
	procShellExecuteW        = shell32.NewProc("ShellExecuteW")
	procSHGetKnownFolderPath = shell32.NewProc("SHGetKnownFolderPath")
	procCoTaskMemFree        = ole32.NewProc("CoTaskMemFree")
)

func utf16(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

// messageBox shows a native dialog; returns true when the user chose Yes/OK.
func messageBox(title, text string, flags uintptr) bool {
	r, _, _ := procMessageBoxW.Call(0,
		uintptr(unsafe.Pointer(utf16(text))),
		uintptr(unsafe.Pointer(utf16(title))),
		flags|mbRTL)
	return r == idYes || (flags&mbYesNo == 0 && r == idOK)
}

// machineGUID reads HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid,
// the stable per-install Windows identifier. "" when unavailable.
func machineGUID() string {
	var key uintptr
	r, _, _ := procRegOpenKeyExW.Call(hkeyLocalMachine,
		uintptr(unsafe.Pointer(utf16(`SOFTWARE\Microsoft\Cryptography`))),
		0, keyRead|keyWow64_64,
		uintptr(unsafe.Pointer(&key)))
	if r != 0 {
		return ""
	}
	defer procRegCloseKey.Call(key)

	buf := make([]uint16, 256)
	size := uint32(len(buf) * 2)
	var valueType uint32
	r, _, _ = procRegQueryValueExW.Call(key,
		uintptr(unsafe.Pointer(utf16("MachineGuid"))),
		0,
		uintptr(unsafe.Pointer(&valueType)),
		uintptr(unsafe.Pointer(&buf[0])),
		uintptr(unsafe.Pointer(&size)))
	if r != 0 || size < 2 {
		return ""
	}
	return syscall.UTF16ToString(buf[:size/2])
}

type guid struct {
	data1 uint32
	data2 uint16
	data3 uint16
	data4 [8]byte
}

// FOLDERID_Desktop / FOLDERID_Programs — honour OneDrive-redirected
// desktops and localised Start-Menu locations.
var (
	folderIDDesktop  = guid{0xB4BFCC3A, 0xDB2C, 0x424C, [8]byte{0xB5, 0xFB, 0x4E, 0x7B, 0x28, 0x2A, 0x3E, 0x1C}}
	folderIDPrograms = guid{0xA77F5D77, 0x2E2B, 0x44C3, [8]byte{0xA6, 0xA2, 0xAB, 0xA6, 0x01, 0x05, 0x4A, 0x51}}
)

func knownFolder(id guid) string {
	var ptr *uint16
	r, _, _ := procSHGetKnownFolderPath.Call(
		uintptr(unsafe.Pointer(&id)), 0, 0,
		uintptr(unsafe.Pointer(&ptr)))
	if r != 0 || ptr == nil {
		return ""
	}
	defer procCoTaskMemFree.Call(uintptr(unsafe.Pointer(ptr)))
	// Read the NUL-terminated UTF-16 string.
	var units []uint16
	for p := ptr; *p != 0; p = (*uint16)(unsafe.Add(unsafe.Pointer(p), 2)) {
		units = append(units, *p)
	}
	return syscall.UTF16ToString(units)
}

func desktopDir() string {
	if d := knownFolder(folderIDDesktop); d != "" {
		return d
	}
	home, _ := os.UserHomeDir()
	return filepath.Join(home, "Desktop")
}

func startMenuDir() string {
	if d := knownFolder(folderIDPrograms); d != "" {
		return filepath.Join(d, "EL GOLEA")
	}
	appData := os.Getenv("APPDATA")
	if appData == "" {
		home, _ := os.UserHomeDir()
		appData = filepath.Join(home, "AppData", "Roaming")
	}
	return filepath.Join(appData, "Microsoft", "Windows", "Start Menu", "Programs", "EL GOLEA")
}

func shortcutPaths(cfg *installedConfig) []string {
	name := cfg.ShortcutName + ".lnk"
	return []string{
		filepath.Join(desktopDir(), name),
		filepath.Join(startMenuDir(), name),
	}
}

// createShortcuts writes .lnk files through WScript.Shell (present on
// every Windows install) so shortcuts carry the program icon and name.
func createShortcuts(dir string, cfg *installedConfig) error {
	target := filepath.Join(dir, cfg.ExeName)
	icon := filepath.Join(dir, "icon.ico")
	var firstErr error
	for _, lnk := range shortcutPaths(cfg) {
		if err := os.MkdirAll(filepath.Dir(lnk), 0o755); err != nil {
			if firstErr == nil {
				firstErr = err
			}
			continue
		}
		script := fmt.Sprintf(
			"$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%s');"+
				"$s.TargetPath='%s';$s.Arguments='--app';$s.WorkingDirectory='%s';"+
				"$s.IconLocation='%s,0';$s.Description='%s';$s.Save()",
			psQuote(lnk), psQuote(target), psQuote(dir), psQuote(icon),
			psQuote(cfg.displayAr()+" — EL GOLEA"))
		cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script)
		cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
		if err := cmd.Run(); err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

func psQuote(s string) string { return strings.ReplaceAll(s, "'", "''") }

func removeShortcuts(cfg *installedConfig) {
	for _, lnk := range shortcutPaths(cfg) {
		_ = os.Remove(lnk)
	}
}

const regUninstallRoot = `Software\Microsoft\Windows\CurrentVersion\Uninstall\`

func regSetString(key uintptr, name, value string) {
	v, _ := syscall.UTF16FromString(value)
	procRegSetValueExW.Call(key,
		uintptr(unsafe.Pointer(utf16(name))), 0, regSZ,
		uintptr(unsafe.Pointer(&v[0])), uintptr(len(v)*2))
}

func regSetDWORD(key uintptr, name string, value uint32) {
	procRegSetValueExW.Call(key,
		uintptr(unsafe.Pointer(utf16(name))), 0, regDWORD,
		uintptr(unsafe.Pointer(&value)), 4)
}

func registerUninstall(dir string, cfg *installedConfig) error {
	var key uintptr
	r, _, _ := procRegCreateKeyExW.Call(hkeyCurrentUser,
		uintptr(unsafe.Pointer(utf16(regUninstallRoot+"ELGOLEA-"+cfg.ProgramID))),
		0, 0, 0, keyWrite, 0,
		uintptr(unsafe.Pointer(&key)), 0)
	if r != 0 {
		return fmt.Errorf("RegCreateKeyEx failed (%d)", r)
	}
	defer procRegCloseKey.Call(key)
	display := cfg.displayAr()
	if cfg.ProgramName != "" && cfg.ProgramName != display {
		display += " — " + cfg.ProgramName
	}
	regSetString(key, "DisplayName", display)
	regSetString(key, "DisplayVersion", stubVersion)
	regSetString(key, "Publisher", "EL GOLEA DEV")
	regSetString(key, "InstallLocation", dir)
	regSetString(key, "DisplayIcon", filepath.Join(dir, "icon.ico"))
	regSetString(key, "UninstallString", `"`+filepath.Join(dir, "uninstall.exe")+`" --uninstall`)
	regSetString(key, "URLInfoAbout", storeURL)
	regSetDWORD(key, "NoModify", 1)
	regSetDWORD(key, "NoRepair", 1)
	return nil
}

func unregisterUninstall(programID string) {
	procRegDeleteTreeW.Call(hkeyCurrentUser,
		uintptr(unsafe.Pointer(utf16(regUninstallRoot+"ELGOLEA-"+programID))))
}

// scheduleSelfDelete removes the installed stub files after this process
// exits (the running exe cannot delete itself). The per-program browser
// profile (login + offline data) is deliberately kept for reinstall.
func scheduleSelfDelete(dir string, cfg *installedConfig) {
	var files []string
	for _, name := range []string{cfg.ExeName, "uninstall.exe", "icon.ico", "config.json", "activation-key.txt"} {
		if name != "" {
			files = append(files, `"`+filepath.Join(dir, name)+`"`)
		}
	}
	if len(files) == 0 {
		return
	}
	script := "timeout /t 2 /nobreak >nul & del /q " + strings.Join(files, " ")
	cmd := exec.Command("cmd.exe", "/c", script)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	_ = cmd.Start()
}

func findEdge() string {
	candidates := []string{
		`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
		`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
	}
	if local := os.Getenv("LOCALAPPDATA"); local != "" {
		candidates = append(candidates, filepath.Join(local, `Microsoft\Edge\Application\msedge.exe`))
	}
	for _, c := range candidates {
		if _, err := os.Stat(c); err == nil {
			return c
		}
	}
	if p, err := exec.LookPath("msedge.exe"); err == nil {
		return p
	}
	return ""
}

// openAppWindow opens launchUrl as a standalone Edge app window with a
// dedicated profile per program (persistent login and offline data,
// isolated from everyday browsing). Falls back to the default browser.
func openAppWindow(dir, url string) error {
	profile := filepath.Join(dir, "profile")
	_ = os.MkdirAll(profile, 0o755)
	if edge := findEdge(); edge != "" {
		cmd := exec.Command(edge,
			"--app="+url,
			"--user-data-dir="+profile,
			"--window-size=1400,900",
			"--no-first-run",
			"--disable-features=Translate",
		)
		if err := cmd.Start(); err == nil {
			return nil
		}
	}
	r, _, _ := procShellExecuteW.Call(0,
		uintptr(unsafe.Pointer(utf16("open"))),
		uintptr(unsafe.Pointer(utf16(url))),
		0, 0, 1) // SW_SHOWNORMAL
	if r <= 32 {
		return fmt.Errorf("ShellExecute failed (%d)", r)
	}
	return nil
}
