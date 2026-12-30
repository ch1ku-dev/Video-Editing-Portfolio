import { ImageResponse } from "next/og";

export const alt = "Soumen Mandal — Video Editor & Motion Designer";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const TAGS = [
  "After Effects",
  "Premiere Pro",
  "Documentary & Retention Edits",
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          backgroundColor: "#FAF9F6",
          backgroundImage:
            "linear-gradient(to right, rgba(20, 20, 20, 0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(20, 20, 20, 0.055) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          color: "#141414",
        }}
      >
        {/* Subtle inset architectural frame */}
        <div
          style={{
            position: "absolute",
            top: 32,
            right: 32,
            bottom: 32,
            left: 32,
            border: "1px solid rgba(20, 20, 20, 0.1)",
            display: "flex",
          }}
        />

        {/* Corner registration ticks matching the portfolio aesthetic */}
        <div
          style={{
            position: "absolute",
            top: 29,
            left: 29,
            width: 7,
            height: 7,
            backgroundColor: "#4B5BB0",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 29,
            right: 29,
            width: 7,
            height: 7,
            backgroundColor: "#4B5BB0",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 29,
            left: 29,
            width: 7,
            height: 7,
            backgroundColor: "#4B5BB0",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 29,
            right: 29,
            width: 7,
            height: 7,
            backgroundColor: "#4B5BB0",
            display: "flex",
          }}
        />

        {/* Top row: dark pill badge + subtle corner status */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "#141414",
              color: "#FAF9F6",
              borderRadius: 9999,
              padding: "10px 20px",
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: "0.14em",
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: 9999,
                backgroundColor: "#7C8CF5",
                marginRight: 10,
                display: "flex",
              }}
            />
            PORTFOLIO / SHOWREEL
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.14em",
              color: "#6B6B6B",
            }}
          >
            2026
          </div>
        </div>

        {/* Middle block: heading + subtitle */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            marginTop: -8,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 76,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              lineHeight: 1.02,
              color: "#141414",
            }}
          >
            Soumen Mandal.
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: 32,
              fontWeight: 500,
              letterSpacing: "-0.015em",
              lineHeight: 1.25,
              color: "#4A4A4A",
            }}
          >
            Video Editor &amp; Motion Designer
          </div>
        </div>

        {/* Bottom row: skill tags + domain */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: 28,
            borderTop: "1px solid rgba(20, 20, 20, 0.12)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            {TAGS.map((tag, index) => (
              <div
                key={tag}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "9px 16px",
                  marginRight: index < TAGS.length - 1 ? 10 : 0,
                  border: "1px solid rgba(20, 20, 20, 0.14)",
                  borderRadius: 9999,
                  backgroundColor: "rgba(255, 255, 255, 0.72)",
                  color: "#2C2C2C",
                  fontSize: 16,
                  fontWeight: 500,
                  letterSpacing: "-0.01em",
                }}
              >
                {tag}
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 18,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: "#4B5BB0",
            }}
          >
            soumen-mandal.vercel.app
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
