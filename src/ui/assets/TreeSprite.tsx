/**
 * One frame in a development-served tree spritesheet.
 *
 * The href is intentionally constrained to the local development route. This
 * prevents a caller from accidentally hotlinking an export's upstream URL.
 */
export interface TreeSpriteFrame {
  href: string;
  sheetWidth: number;
  sheetHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function TreeSprite({
  frame,
  centerX,
  centerY,
  displayWidth = frame.width,
  displayHeight = frame.height,
}: {
  frame: TreeSpriteFrame;
  centerX: number;
  centerY: number;
  displayWidth?: number;
  displayHeight?: number;
}) {
  if (!isValidFrame(frame) || !Number.isFinite(centerX) || !Number.isFinite(centerY)
    || !Number.isFinite(displayWidth) || !Number.isFinite(displayHeight)
    || displayWidth <= 0 || displayHeight <= 0) return null;

  return (
    <svg
      x={centerX - displayWidth / 2}
      y={centerY - displayHeight / 2}
      width={displayWidth}
      height={displayHeight}
      viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
      preserveAspectRatio="xMidYMid meet"
      overflow="hidden"
      pointerEvents="none"
      aria-hidden="true"
    >
      <image
        href={frame.href}
        x={0}
        y={0}
        width={frame.sheetWidth}
        height={frame.sheetHeight}
        preserveAspectRatio="none"
      />
    </svg>
  );
}

function isValidFrame(frame: TreeSpriteFrame): boolean {
  return typeof frame.href === 'string'
    && frame.href.startsWith('/__official-assets/')
    && [frame.sheetWidth, frame.sheetHeight, frame.x, frame.y, frame.width, frame.height]
      .every(Number.isFinite)
    && frame.sheetWidth > 0 && frame.sheetHeight > 0
    && frame.x >= 0 && frame.y >= 0 && frame.width > 0 && frame.height > 0
    && frame.x + frame.width <= frame.sheetWidth
    && frame.y + frame.height <= frame.sheetHeight;
}
