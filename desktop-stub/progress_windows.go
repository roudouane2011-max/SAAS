//go:build windows

package main

// Native Arabic RTL progress window shown from the moment the personal
// installer starts, so the customer always sees what is happening
// (verify → download % → install → open) instead of silence that reads
// as a hang while the real installer downloads.

import (
	"runtime"
	"sync"
	"syscall"
	"time"
	"unsafe"
)

const (
	wsPopup        = 0x80000000
	wsCaption      = 0x00C00000
	wsVisible      = 0x10000000
	wsChild        = 0x40000000
	wsExLayoutRTL  = 0x00400000
	wsExAppWindow  = 0x00040000
	ssLeft         = 0x00000000
	ssCenter       = 0x00000001
	pbsSmooth      = 0x00000001
	pbsMarquee     = 0x00000008
	pbmSetPos      = 0x0402
	pbmSetRange32  = 0x0406
	pbmSetMarquee  = 0x040A
	wmDestroy      = 0x0002
	wmClose        = 0x0010
	wmSetFont      = 0x0030
	smCXScreen     = 0
	smCYScreen     = 1
	iccProgress    = 0x00000020
	defaultGUIFont = 17
	colorWindow    = 5
	idcArrow       = 32512
	pmRemove       = 0x0001
)

var (
	comctl32 = syscall.NewLazyDLL("comctl32.dll")
	gdi32    = syscall.NewLazyDLL("gdi32.dll")
	kernel32 = syscall.NewLazyDLL("kernel32.dll")

	procRegisterClassExW    = user32.NewProc("RegisterClassExW")
	procCreateWindowExW     = user32.NewProc("CreateWindowExW")
	procDefWindowProcW      = user32.NewProc("DefWindowProcW")
	procDestroyWindow       = user32.NewProc("DestroyWindow")
	procShowWindow          = user32.NewProc("ShowWindow")
	procUpdateWindow        = user32.NewProc("UpdateWindow")
	procPeekMessageW        = user32.NewProc("PeekMessageW")
	procTranslateMessage    = user32.NewProc("TranslateMessage")
	procDispatchMessageW    = user32.NewProc("DispatchMessageW")
	procSetWindowTextW      = user32.NewProc("SetWindowTextW")
	procSendMessageW        = user32.NewProc("SendMessageW")
	procGetWindowLongW      = user32.NewProc("GetWindowLongW")
	procSetWindowLongW      = user32.NewProc("SetWindowLongW")
	procGetSystemMetrics    = user32.NewProc("GetSystemMetrics")
	procLoadCursorW         = user32.NewProc("LoadCursorW")
	procSetForegroundWindow = user32.NewProc("SetForegroundWindow")
	procInitCommonControls  = comctl32.NewProc("InitCommonControlsEx")
	procGetStockObject      = gdi32.NewProc("GetStockObject")
	procGetModuleHandleW    = kernel32.NewProc("GetModuleHandleW")
)

type wndClassEx struct {
	size       uint32
	style      uint32
	wndProc    uintptr
	clsExtra   int32
	wndExtra   int32
	instance   uintptr
	icon       uintptr
	cursor     uintptr
	background uintptr
	menuName   *uint16
	className  *uint16
	iconSm     uintptr
}

type winMsg struct {
	hwnd    uintptr
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	ptX     int32
	ptY     int32
}

type initCommonControlsEx struct {
	size uint32
	icc  uint32
}

var gwlStyleIndex = -16 // GWL_STYLE

var progressWndProc = syscall.NewCallback(func(hwnd uintptr, msg uint32, wParam, lParam uintptr) uintptr {
	switch msg {
	case wmClose:
		return 0 // no closing mid-install; the flow closes it
	case wmDestroy:
		return 0
	}
	r, _, _ := procDefWindowProcW.Call(hwnd, uintptr(msg), wParam, lParam)
	return r
})

var registerProgressClass sync.Once

type progCmd struct {
	title   string
	stage   string
	percent int // 0..100, or -1 for marquee
	close   bool
}

type progressWindow struct {
	cmds chan progCmd
	done chan struct{}
	once sync.Once
}

func startProgress(title string) *progressWindow {
	p := &progressWindow{cmds: make(chan progCmd, 64), done: make(chan struct{})}
	ready := make(chan struct{})
	go p.loop(title, ready)
	<-ready
	return p
}

func (p *progressWindow) loop(title string, ready chan struct{}) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	defer close(p.done)

	icc := initCommonControlsEx{size: 8, icc: iccProgress}
	procInitCommonControls.Call(uintptr(unsafe.Pointer(&icc)))
	instance, _, _ := procGetModuleHandleW.Call(0)

	registerProgressClass.Do(func() {
		cursor, _, _ := procLoadCursorW.Call(0, idcArrow)
		class := wndClassEx{
			size:       uint32(unsafe.Sizeof(wndClassEx{})),
			wndProc:    progressWndProc,
			instance:   instance,
			cursor:     cursor,
			background: colorWindow + 1,
			className:  utf16("ELGOLEAProgress"),
		}
		procRegisterClassExW.Call(uintptr(unsafe.Pointer(&class)))
	})

	const width, height = 460, 190
	screenW, _, _ := procGetSystemMetrics.Call(smCXScreen)
	screenH, _, _ := procGetSystemMetrics.Call(smCYScreen)
	x := (int(screenW) - width) / 2
	y := (int(screenH) - height) / 2

	hwnd, _, _ := procCreateWindowExW.Call(
		wsExLayoutRTL|wsExAppWindow,
		uintptr(unsafe.Pointer(utf16("ELGOLEAProgress"))),
		uintptr(unsafe.Pointer(utf16(title))),
		wsPopup|wsCaption|wsVisible,
		uintptr(x), uintptr(y), width, height,
		0, 0, instance, 0)
	if hwnd == 0 {
		close(ready)
		for cmd := range p.cmds {
			if cmd.close {
				return
			}
		}
		return
	}

	font, _, _ := procGetStockObject.Call(defaultGUIFont)
	child := func(class, text string, style uintptr, cx, cy, cw, ch int) uintptr {
		h, _, _ := procCreateWindowExW.Call(
			wsExLayoutRTL,
			uintptr(unsafe.Pointer(utf16(class))),
			uintptr(unsafe.Pointer(utf16(text))),
			wsChild|wsVisible|style,
			uintptr(cx), uintptr(cy), uintptr(cw), uintptr(ch),
			hwnd, 0, instance, 0)
		if h != 0 && font != 0 {
			procSendMessageW.Call(h, wmSetFont, font, 1)
		}
		return h
	}
	stageLabel := child("STATIC", "جارٍ التحقق من المثبّت الشخصي…", ssLeft, 20, 18, width-40, 52)
	bar := child("msctls_progress32", "", pbsSmooth, 20, 82, width-40, 22)
	percentLabel := child("STATIC", "", ssCenter, 20, 114, width-40, 24)
	procSendMessageW.Call(bar, pbmSetRange32, 0, 100)
	procShowWindow.Call(hwnd, 5) // SW_SHOW
	procUpdateWindow.Call(hwnd)
	procSetForegroundWindow.Call(hwnd)
	close(ready)

	marquee := false
	apply := func(cmd progCmd) {
		if cmd.title != "" {
			procSetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(utf16(cmd.title))))
		}
		if cmd.stage != "" {
			procSetWindowTextW.Call(stageLabel, uintptr(unsafe.Pointer(utf16(cmd.stage))))
		}
		if cmd.percent == -1 {
			if !marquee {
				style, _, _ := procGetWindowLongW.Call(bar, uintptr(gwlStyleIndex))
				procSetWindowLongW.Call(bar, uintptr(gwlStyleIndex), style|pbsMarquee)
				procSendMessageW.Call(bar, pbmSetMarquee, 1, 30)
				marquee = true
			}
			procSetWindowTextW.Call(percentLabel, uintptr(unsafe.Pointer(utf16(""))))
		} else if cmd.percent >= 0 {
			if marquee {
				procSendMessageW.Call(bar, pbmSetMarquee, 0, 0)
				style, _, _ := procGetWindowLongW.Call(bar, uintptr(gwlStyleIndex))
				procSetWindowLongW.Call(bar, uintptr(gwlStyleIndex), style&^uintptr(pbsMarquee))
				marquee = false
			}
			procSendMessageW.Call(bar, pbmSetPos, uintptr(cmd.percent), 0)
			procSetWindowTextW.Call(percentLabel,
				uintptr(unsafe.Pointer(utf16(percentText(cmd.percent)))))
		}
	}

	for {
		var msg winMsg
		for {
			r, _, _ := procPeekMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0, pmRemove)
			if r == 0 {
				break
			}
			procTranslateMessage.Call(uintptr(unsafe.Pointer(&msg)))
			procDispatchMessageW.Call(uintptr(unsafe.Pointer(&msg)))
		}
		select {
		case cmd := <-p.cmds:
			if cmd.close {
				procDestroyWindow.Call(hwnd)
				return
			}
			apply(cmd)
		case <-time.After(15 * time.Millisecond):
		}
	}
}

func (p *progressWindow) send(cmd progCmd) {
	if p == nil {
		return
	}
	select {
	case p.cmds <- cmd:
	default: // coalesce: a dropped intermediate update is fine
	}
}

// setStage shows a stage with a determinate percent (0..100).
func (p *progressWindow) setStage(stage string, percent int) {
	if percent < 0 {
		percent = 0
	}
	if percent > 100 {
		percent = 100
	}
	p.send(progCmd{stage: stage, percent: percent})
}

// setWorking shows a stage with an animated marquee bar (unknown length).
func (p *progressWindow) setWorking(stage string) {
	p.send(progCmd{stage: stage, percent: -1})
}

func (p *progressWindow) setTitle(title string) {
	p.send(progCmd{title: title, percent: -2})
}

func (p *progressWindow) close() {
	if p == nil {
		return
	}
	p.once.Do(func() {
		select {
		case p.cmds <- progCmd{close: true}:
		case <-p.done:
		}
		<-p.done
	})
}
