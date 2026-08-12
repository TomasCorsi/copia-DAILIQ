import { cn } from "@/lib/utils";
import markDark from "@/assets/dailyq-mark-dark.png.asset.json";
import markLight from "@/assets/dailyq-mark-light.png.asset.json";
import logoDark from "@/assets/dailyq-logo-dark.png.asset.json";
import logoLight from "@/assets/dailyq-logo-light.png.asset.json";

type Props = {
  variant?: "mark" | "lockup";
  className?: string;
  /** Force a specific theme variant (e.g. on a fixed-color background like the splash). */
  forceTheme?: "light" | "dark";
  alt?: string;
};

/**
 * DAILYQ logo. By default adapts to the current theme via Tailwind's `dark:` variant:
 * - light mode → black logo
 * - dark mode  → white logo
 */
export function DailyQLogo({ variant = "mark", className, forceTheme, alt = "DAILYQ" }: Props) {
  const darkSrc = variant === "mark" ? markDark.url : logoDark.url;
  const lightSrc = variant === "mark" ? markLight.url : logoLight.url;

  if (forceTheme === "light") {
    return <img src={darkSrc} alt={alt} className={cn("select-none", className)} draggable={false} />;
  }
  if (forceTheme === "dark") {
    return <img src={lightSrc} alt={alt} className={cn("select-none", className)} draggable={false} />;
  }

  return (
    <>
      <img
        src={darkSrc}
        alt={alt}
        className={cn("block select-none dark:hidden", className)}
        draggable={false}
      />
      <img
        src={lightSrc}
        alt=""
        aria-hidden="true"
        className={cn("hidden select-none dark:block", className)}
        draggable={false}
      />
    </>
  );
}