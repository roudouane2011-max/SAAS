package main

import (
	"bytes"
	"encoding/binary"
)

// iconICO returns the embedded EL GOLEA icon (64×64 .ico): a gold
// rounded square with a dark "E", matching the black-and-gold identity.
// It is generated in code so the stub builds from source alone with no
// binary asset; shortcuts and the uninstall entry point at the written
// icon.ico in the install dir.
func iconICO() []byte {
	const size = 64
	// XOR bitmap: bottom-up BGRA rows.
	pixels := make([]byte, 0, size*size*4)
	for y := size - 1; y >= 0; y-- {
		for x := 0; x < size; x++ {
			r, g, b, a := iconPixel(x, y, size)
			pixels = append(pixels, b, g, r, a)
		}
	}
	// AND mask: 1 bit per pixel, rows padded to 32 bits; all zero
	// because the alpha channel carries transparency.
	mask := make([]byte, size*((size+31)/32)*4)

	var img bytes.Buffer
	// BITMAPINFOHEADER (height doubled: XOR + AND masks).
	_ = binary.Write(&img, binary.LittleEndian, uint32(40))
	_ = binary.Write(&img, binary.LittleEndian, int32(size))
	_ = binary.Write(&img, binary.LittleEndian, int32(size*2))
	_ = binary.Write(&img, binary.LittleEndian, uint16(1))
	_ = binary.Write(&img, binary.LittleEndian, uint16(32))
	_ = binary.Write(&img, binary.LittleEndian, uint32(0)) // BI_RGB
	_ = binary.Write(&img, binary.LittleEndian, uint32(len(pixels)+len(mask)))
	_ = binary.Write(&img, binary.LittleEndian, int32(0))
	_ = binary.Write(&img, binary.LittleEndian, int32(0))
	_ = binary.Write(&img, binary.LittleEndian, uint32(0))
	_ = binary.Write(&img, binary.LittleEndian, uint32(0))
	img.Write(pixels)
	img.Write(mask)

	var ico bytes.Buffer
	// ICONDIR
	_ = binary.Write(&ico, binary.LittleEndian, uint16(0)) // reserved
	_ = binary.Write(&ico, binary.LittleEndian, uint16(1)) // type: icon
	_ = binary.Write(&ico, binary.LittleEndian, uint16(1)) // count
	// ICONDIRENTRY
	ico.WriteByte(size)                                     // width (64; 0 would mean 256)
	ico.WriteByte(size)                                     // height
	ico.WriteByte(0)                                        // palette colours
	ico.WriteByte(0)                                        // reserved
	_ = binary.Write(&ico, binary.LittleEndian, uint16(1))  // planes
	_ = binary.Write(&ico, binary.LittleEndian, uint16(32)) // bits per pixel
	_ = binary.Write(&ico, binary.LittleEndian, uint32(img.Len()))
	_ = binary.Write(&ico, binary.LittleEndian, uint32(6+16)) // offset
	ico.Write(img.Bytes())
	return ico.Bytes()
}

func iconPixel(x, y, size int) (r, g, b, a byte) {
	// Rounded corners (radius 12) are transparent.
	const radius = 12
	cx, cy := x, y
	if cx >= size-radius {
		cx = size - 1 - cx
	}
	if cy >= size-radius {
		cy = size - 1 - cy
	}
	if cx < radius && cy < radius {
		dx, dy := radius-1-cx, radius-1-cy
		if dx*dx+dy*dy > radius*radius {
			return 0, 0, 0, 0
		}
	}
	// Dark "E" on gold.
	inE := (x >= 18 && x <= 26 && y >= 16 && y <= 48) || // stem
		(x >= 18 && x <= 46 && y >= 16 && y <= 23) || // top bar
		(x >= 18 && x <= 41 && y >= 29 && y <= 35) || // middle bar
		(x >= 18 && x <= 46 && y >= 41 && y <= 48) // bottom bar
	if inE {
		return 0x14, 0x14, 0x14, 0xFF
	}
	return 0xD4, 0xAF, 0x37, 0xFF
}
