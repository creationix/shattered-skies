import AppKit
let directory = URL(fileURLWithPath: CommandLine.arguments[1])
func color(_ hex: Int) -> NSColor {
    NSColor(srgbRed: CGFloat(hex >> 16)/255, green: CGFloat((hex >> 8) & 255)/255, blue: CGFloat(hex & 255)/255, alpha: 1)
}
for size in [16, 32, 128, 256, 512] {
    for factor in [1,2] {
        let pixels = size * factor
        let image = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
           bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
           bytesPerRow: 0, bitsPerPixel: 0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: image)
        let scale = CGFloat(pixels)/1024
        NSGraphicsContext.current!.cgContext.scaleBy(x: scale, y: scale)
        let frame = NSBezierPath(roundedRect: NSRect(x: 90,y: 90,width: 844,height: 844), xRadius: 196, yRadius: 196)
        NSGradient(starting: color(0x101830), ending: color(0x245872))!.draw(in: frame, angle: 90)
        func facet(_ shade:Int, _ pts:[(Int,Int)]) {
            let path = NSBezierPath()
            for (i,p) in pts.enumerated() {
                let point = NSPoint(x:p.0,y:p.1)
                if i == 0 { path.move(to:point) } else { path.line(to:point) }
            }
            path.close()
            color(shade).setFill()
            path.fill()
        }
        facet(0x43e4e0,[(184,498),(494,361),(460,209),(250,320)])
        facet(0x428abc,[(250,320),(494,361),(460,209)])
        facet(0x8680ed,[(530,361),(840,498),(772,317),(554,211)])
        facet(0x5c51b8,[(530,361),(772,317),(554,211)])
        facet(0xffb53c,[(184,721),(377,588),(512,813),(647,588),(840,721),(749,525),(512,420),(275,525)])
        facet(0xffdf83,[(377,588),(512,813),(647,588),(512,420)])
        facet(0xff9437,[(512,420),(647,588),(840,721),(749,525)])
        NSGraphicsContext.restoreGraphicsState()
        let suffix = factor == 2 ? "@2x" : ""
        let file = directory.appendingPathComponent("icon_\(size)x\(size)\(suffix).png")
        try image.representation(using: .png, properties: [:])!.write(to:file)
    }
}
