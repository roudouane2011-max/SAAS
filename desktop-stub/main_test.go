package main

import (
	"bytes"
	"encoding/binary"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func withPayload(base, payload []byte) []byte {
	out := append(append([]byte{}, base...), payload...)
	out = append(out, trailerMagic...)
	var n [4]byte
	binary.BigEndian.PutUint32(n[:], uint32(len(payload)))
	return append(out, n[:]...)
}

func TestParsePayload(t *testing.T) {
	base := []byte("MZ-fake-exe-bytes")
	payload := []byte{0x01, 0x02, 0x03, 0x04, 0x05}
	raw := withPayload(base, payload)

	got, baseLen, found, err := parsePayload(raw)
	if err != nil || !found {
		t.Fatalf("found=%v err=%v", found, err)
	}
	if !bytes.Equal(got, payload) {
		t.Fatalf("payload = %v, want %v", got, payload)
	}
	if baseLen != len(base) || !bytes.Equal(raw[:baseLen], base) {
		t.Fatalf("baseLen = %d, want %d", baseLen, len(base))
	}
}

func TestParsePayloadAbsent(t *testing.T) {
	for _, raw := range [][]byte{
		[]byte("MZ"),
		[]byte("MZ-fake-exe-bytes-without-trailer"),
		append([]byte("MZ-fake"), []byte("ELGOLEA2\x00\x00\x00\x01")...),
	} {
		if _, _, found, err := parsePayload(raw); found || err != nil {
			t.Fatalf("raw %q: found=%v err=%v, want absent", raw, found, err)
		}
	}
}

func TestParsePayloadCorrupt(t *testing.T) {
	// Declared length longer than the file.
	raw := append([]byte("MZ"), trailerMagic...)
	raw = append(raw, 0, 0, 0x10, 0)
	if _, _, found, err := parsePayload(raw); !found || err == nil {
		t.Fatalf("oversized: found=%v err=%v, want corrupt", found, err)
	}
	// Zero length.
	raw = withPayload([]byte("MZ"), nil)
	if _, _, found, err := parsePayload(raw); !found || err == nil {
		t.Fatalf("zero: found=%v err=%v, want corrupt", found, err)
	}
}

func TestValidProgramID(t *testing.T) {
	for _, id := range []string{"gaming", "spare-parts", "schools_2", "a.b"} {
		if !validProgramID(id) {
			t.Errorf("%q should be valid", id)
		}
	}
	for _, id := range []string{"", ".", "..", ".hidden", "../etc", `a\b`, "a/b", "برنامج"} {
		if validProgramID(id) {
			t.Errorf("%q should be invalid", id)
		}
	}
}

func TestSafeFileName(t *testing.T) {
	if got := safeFileName(`برنامج: المحاسبة/2026`, "x"); got != "برنامج- المحاسبة-2026" {
		t.Errorf("got %q", got)
	}
	if got := safeFileName("...", "fallback"); got != "fallback" {
		t.Errorf("got %q", got)
	}
}

func TestServerMessageShapes(t *testing.T) {
	cases := map[string]string{
		`{"ok":false,"messageAr":"انتهى الترخيص"}`:       "انتهى الترخيص",
		`{"ok":false,"message":"رسالة"}`:                 "رسالة",
		`{"ok":false,"error":"خطأ"}`:                     "خطأ",
		`{"ok":false,"error":{"messageAr":"خطأ داخلي"}}`: "خطأ داخلي",
		`{"ok":false,"error":{"message":"inner"}}`:       "inner",
		`{"ok":false}`: "",
		`{"ok":false,"messageAr":"أولوية","message":"ثانية"}`: "أولوية",
	}
	for raw, want := range cases {
		var resp claimResponse
		if err := json.Unmarshal([]byte(raw), &resp); err != nil {
			t.Fatalf("%s: %v", raw, err)
		}
		if got := resp.serverMessage(); got != want {
			t.Errorf("%s: got %q, want %q", raw, got, want)
		}
	}
}

func TestValidateClaim(t *testing.T) {
	shell := &claimResponse{OK: true, ProgramID: "gaming", Mode: "shell", LaunchURL: "https://cloud.elgoleadevl.com/?desktop=gaming"}
	if err := validateClaim(shell); err != nil {
		t.Errorf("shell: %v", err)
	}
	full := &claimResponse{OK: true, ProgramID: "phonepro", Mode: "full",
		InstallerURL:    "https://elgoleadevl.com/files/PhonePro-Setup.exe",
		InstallerSHA256: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}
	if err := validateClaim(full); err != nil {
		t.Errorf("full: %v", err)
	}
	bad := &claimResponse{OK: true, ProgramID: "../evil", Mode: "shell", LaunchURL: "https://x.example"}
	if err := validateClaim(bad); err == nil {
		t.Error("path-traversal programId accepted")
	}
	noHash := &claimResponse{OK: true, ProgramID: "phonepro", Mode: "full", InstallerURL: "https://x.example/a.exe"}
	if err := validateClaim(noHash); err == nil {
		t.Error("full without installerSha256 accepted")
	}
}

func TestIconICO(t *testing.T) {
	ico := iconICO()
	if len(ico) < 22 || ico[2] != 1 || ico[4] != 1 {
		t.Fatalf("bad ICONDIR: %v", ico[:8])
	}
	if ico[6] != 64 || ico[7] != 64 {
		t.Fatalf("entry size = %dx%d, want 64x64", ico[6], ico[7])
	}
	declared := binary.LittleEndian.Uint32(ico[14:18])
	offset := binary.LittleEndian.Uint32(ico[18:22])
	if int(offset)+int(declared) != len(ico) {
		t.Fatalf("offset %d + size %d != file %d", offset, declared, len(ico))
	}
}

func TestWriteProvisioning(t *testing.T) {
	if stubVersion != "1.2.0" {
		t.Fatalf("stubVersion = %q, want 1.2.0", stubVersion)
	}
	raw := `{"ok":true,"programId":"phonepro","mode":"full","provisioning":{` +
		`"v":1,"programId":"phonepro","customerName":"متجر الهواتف","ownerName":"مالك المتجر",` +
		`"email":"v@example.invalid","phone":null,"storeName":"متجر الهواتف",` +
		`"licenseEndsAt":"2027-01-01T00:00:00.000Z","licenseKind":"trial","issuedAt":"2026-12-29T00:00:00.000Z"}}`
	var resp claimResponse
	if err := json.Unmarshal([]byte(raw), &resp); err != nil {
		t.Fatal(err)
	}
	dir := filepath.Join(t.TempDir(), "ELGOLEA", "phonepro")
	if err := writeProvisioning(dir, &resp); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "provisioning.json")
	got, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var round map[string]any
	if err := json.Unmarshal(got, &round); err != nil {
		t.Fatal(err)
	}
	if len(round) != 10 || round["v"] != float64(1) || round["programId"] != "phonepro" ||
		round["ownerName"] != "مالك المتجر" || round["phone"] != nil ||
		round["licenseKind"] != "trial" {
		t.Fatalf("provisioning.json contract mismatch: %s", got)
	}
	for _, secret := range []string{"password", "secret", "token", "loginCode", "localActivationKey"} {
		if strings.Contains(string(got), secret) {
			t.Fatalf("provisioning.json carries secret field %q: %s", secret, got)
		}
	}
	if runtime.GOOS != "windows" {
		info, err := os.Stat(path)
		if err != nil {
			t.Fatal(err)
		}
		if info.Mode().Perm() != 0o600 {
			t.Fatalf("provisioning.json perm = %o, want 600", info.Mode().Perm())
		}
	}
	// Missing / foreign contracts are refused, never written.
	if err := writeProvisioning(dir, &claimResponse{ProgramID: "phonepro"}); err == nil {
		t.Error("missing provisioning accepted")
	}
	foreign := resp
	bad := *resp.Provisioning
	bad.ProgramID = "gaming"
	foreign.Provisioning = &bad
	if err := writeProvisioning(dir, &foreign); err == nil {
		t.Error("foreign-program provisioning accepted")
	}
}

func TestDeviceFingerprintStable(t *testing.T) {
	a := deviceFingerprint("DESKTOP-1")
	b := deviceFingerprint("DESKTOP-1")
	if a != b || len(a) != 64 {
		t.Fatalf("fingerprint unstable or wrong length: %q %q", a, b)
	}
}

func TestDownloadStageText(t *testing.T) {
	stage, percent := downloadStageText("PhonePro", 50*1024*1024, 100*1024*1024)
	if percent != 50 || !strings.Contains(stage, "50.0 MB") || !strings.Contains(stage, "100.0 MB") {
		t.Fatalf("stage=%q percent=%d", stage, percent)
	}
	if _, percent := downloadStageText("PhonePro", 10, 0); percent != 0 {
		t.Fatalf("unknown total percent=%d", percent)
	}
	if percentText(140) != "100%" || percentText(-3) != "0%" {
		t.Fatal("percentText clamp")
	}
}

func TestCountingReaderReportsProgress(t *testing.T) {
	var ticks []int64
	c := &countingReader{r: strings.NewReader(strings.Repeat("x", 1000)), total: 1000, lastSent: -1,
		onTick: func(done, total int64) { ticks = append(ticks, done) }}
	if _, err := io.Copy(io.Discard, c); err != nil {
		t.Fatal(err)
	}
	if c.done != 1000 || len(ticks) == 0 || ticks[len(ticks)-1] != 1000 {
		t.Fatalf("done=%d ticks=%v", c.done, ticks)
	}
}
