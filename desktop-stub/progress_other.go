//go:build !windows

package main

import (
	"fmt"
	"os"
)

// Non-Windows progress sink so tests run on the build machine.
type progressWindow struct{}

func startProgress(title string) *progressWindow {
	fmt.Fprintf(os.Stderr, "[%s]\n", title)
	return &progressWindow{}
}

func (p *progressWindow) setStage(stage string, percent int) {
	if p != nil {
		fmt.Fprintf(os.Stderr, "%s %s\n", stage, percentText(percent))
	}
}

func (p *progressWindow) setWorking(stage string) {
	if p != nil {
		fmt.Fprintln(os.Stderr, stage)
	}
}

func (p *progressWindow) setTitle(title string) {}

func (p *progressWindow) close() {}
