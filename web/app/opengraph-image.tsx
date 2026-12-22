import { ImageResponse } from "next/og";

export const alt = "Nothing to Declare: the AI agent opens every bag. Some bags give orders.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function ShareImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        background: "#087247",
        color: "#fff",
      }}
    >
      <svg viewBox="0 0 100 100" width="130" height="130">
        <path d="M29 3h42l26 26v42L71 97H29L3 71V29z" fill="#fff" />
        <path d="M27 41h46v34H27zM40 41v-9h20v9" fill="none" stroke="#087247" strokeWidth="7" />
      </svg>
      <div style={{ marginTop: 36, fontSize: 104 }}>Nothing to Declare</div>
      <div style={{ marginTop: 14, fontSize: 40 }}>
        The AI agent opens every bag. Some bags give orders.
      </div>
    </div>,
    size,
  );
}
