import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  const letter = (process.env.NEXT_PUBLIC_STUDIO_NAME ?? "S").charAt(0).toUpperCase();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        background: "#e76cc1", color: "#2a0b22", fontSize: 100, fontWeight: 600 }}>
        {letter}
      </div>
    ),
    size,
  );
}
