//go:build !windows

// Non-Windows stubs so `go vet` / `go test` run on the build machine.
// The shipped stub is Windows-only (see Dockerfile).
package main

import (
	"fmt"
	"os"
	"path/filepath"
)

const (
	mbOK    = 0x00000000
	mbYesNo = 0x00000004
	mbError = 0x00000010
	mbWarn  = 0x00000030
	mbInfo  = 0x00000040
)

func messageBox(title, text string, flags uintptr) bool {
	fmt.Fprintf(os.Stderr, "[%s] %s\n", title, text)
	return true
}

func machineGUID() string { return "" }

func desktopDir() string {
	home, _ := os.UserHomeDir()
	return filepath.Join(home, "Desktop")
}

func createShortcuts(dir string, cfg *installedConfig) error { return nil }

func removeShortcuts(cfg *installedConfig) {}

func registerUninstall(dir string, cfg *installedConfig) error { return nil }

func unregisterUninstall(programID string) {}

func scheduleSelfDelete(dir string, cfg *installedConfig) {
	for _, name := range []string{cfg.ExeName, "uninstall.exe", "icon.ico", "config.json", "activation-key.txt"} {
		if name != "" {
			_ = os.Remove(filepath.Join(dir, name))
		}
	}
}

func openAppWindow(dir, url string) error {
	return fmt.Errorf("فتح نافذة البرنامج مدعوم على ويندوز فقط")
}
