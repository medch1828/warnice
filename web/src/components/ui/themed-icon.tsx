/* eslint-disable @next/next/no-img-element -- static SVG icons exported from Figma */

type Props = {
  light: string;
  dark?: string;
  size: number;
  className?: string;
};

/** A Figma-exported SVG icon with an optional dark-theme variant. */
export function ThemedIcon({ light, dark, size, className = "" }: Props) {
  return (
    <span aria-hidden className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }}>
      <img alt="" src={light} className={`absolute inset-0 block size-full max-w-none ${dark ? "dark:hidden" : ""}`} />
      {dark && <img alt="" src={dark} className="absolute inset-0 hidden size-full max-w-none dark:block" />}
    </span>
  );
}

export const icons = {
  heroTemperature: { light: "/figma/light/temperature.svg", dark: "/figma/dark/temperature.svg" },
  heroWaterdrop: { light: "/figma/light/waterdrop.svg", dark: "/figma/dark/waterdrop-sm.svg" },
  heroWind: { light: "/figma/light/wind.svg", dark: "/figma/dark/wind-sm.svg" },
  snowflake: { light: "/figma/light/snowflake.svg", dark: "/figma/dark/snowflake.svg" },
  cameraOnPanel: { light: "/figma/brand/camera-on-dark.svg" },
  camera: { light: "/figma/light/camera.svg", dark: "/figma/dark/camera.svg" },
  wind: { light: "/figma/light/wind.svg", dark: "/figma/dark/wind.svg" },
  waterdrop: { light: "/figma/light/waterdrop.svg", dark: "/figma/dark/waterdrop.svg" },
  thermometer: { light: "/figma/light/thermometer.svg", dark: "/figma/dark/thermometer.svg" },
  letter: { light: "/figma/light/letter.svg", dark: "/figma/dark/letter.svg" },
  phone: { light: "/figma/light/phone.svg", dark: "/figma/dark/phone.svg" },
  documentOnPanel: { light: "/figma/brand/document-on-dark.svg", dark: "/figma/dark/document.svg" },
} as const;
