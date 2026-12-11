import { useMemo } from "react";

interface SplitFlapTextProps {
  /** Text displayed on the mechanical departure board */
  text: string;
  /** Optional key (e.g. active language) to re-trigger the mechanical flip even if text matches */
  flipKey?: string | number;
  /** "tile" renders framed Solari station-code cells (e.g. ANK / KRS); "strip" renders compact board micro-flaps */
  variant?: "tile" | "strip";
  /** Additional classes for the outer wrapper */
  className?: string;
  /** Text color / weight classes applied to character glyphs */
  tileTextClassName?: string;
  /** Keep all tokens on a single horizontal row from sm (640px) upward while wrapping safely on mobile */
  singleLineDesktop?: boolean;
  /** Maximum stagger spread across all glyphs in milliseconds (total wave ~350ms) */
  maxStaggerMs?: number;
}

interface FlapToken {
  kind: "word" | "space" | "separator";
  chars: { char: string; index: number }[];
}

const FLIP_DURATION_MS = 240;

export function SplitFlapText({
  text,
  flipKey,
  variant = "strip",
  className = "",
  tileTextClassName = "",
  singleLineDesktop = false,
  maxStaggerMs = 110,
}: SplitFlapTextProps) {
  const { tokens, totalGlyphs } = useMemo(() => {
    const rawParts = text.split(/( )/);
    const builtTokens: FlapToken[] = [];
    let glyphCounter = 0;

    for (const part of rawParts) {
      if (part === "") continue;
      if (part === " ") {
        builtTokens.push({ kind: "space", chars: [] });
        continue;
      }
      if (part === "·") {
        builtTokens.push({
          kind: "separator",
          chars: [{ char: "·", index: glyphCounter++ }],
        });
        continue;
      }

      const chars = Array.from(part).map((char) => ({
        char,
        index: glyphCounter++,
      }));
      builtTokens.push({ kind: "word", chars });
    }

    return { tokens: builtTokens, totalGlyphs: glyphCounter };
  }, [text]);

  const stepMs =
    totalGlyphs > 1 ? Math.min(18, maxStaggerMs / (totalGlyphs - 1)) : 0;
  const triggerKey = `${flipKey ?? ""}:${text}`;

  const isTile = variant === "tile";
  const wrapClass = singleLineDesktop ? "flex-wrap sm:flex-nowrap" : "flex-wrap";

  return (
    <span
      data-split-flap={variant}
      aria-label={text}
      className={`inline-flex ${wrapClass} items-center ${
        isTile ? "gap-[3px]" : "gap-y-1"
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex ${wrapClass} items-center ${
          isTile ? "gap-[3px]" : "gap-y-1"
        }`}
      >
        {tokens.map((token, tokenIdx) => {
          if (token.kind === "space") {
            return (
              <span
                key={`sp-${tokenIdx}`}
                className={
                  isTile ? "inline-block w-1.5" : "inline-block w-[0.34em]"
                }
              >
                {" "}
              </span>
            );
          }

          if (token.kind === "separator") {
            const sep = token.chars[0];
            const delayMs = Math.round(sep.index * stepMs);
            return (
              <span
                key={`sep-${tokenIdx}`}
                className="inline-flex items-center justify-center px-0.5 text-[#E09F3E]/75"
              >
                <span
                  key={`${triggerKey}-${sep.index}`}
                  className="split-flap-char leading-none"
                  style={{
                    animationDuration: `${FLIP_DURATION_MS}ms`,
                    animationDelay: `${delayMs}ms`,
                  }}
                >
                  {sep.char}
                </span>
              </span>
            );
          }

          return (
            <span
              key={`w-${tokenIdx}`}
              className={`inline-flex shrink-0 items-center ${
                isTile ? "gap-[3px]" : "gap-[1px]"
              }`}
            >
              {token.chars.map(({ char, index }) => {
                const delayMs = Math.round(index * stepMs);

                if (isTile) {
                  return (
                    <span
                      key={`tile-${index}`}
                      className="relative inline-flex h-7 min-w-[1.45rem] items-center justify-center overflow-hidden rounded-[4px] border border-white/15 bg-[#0A0F17]/95 px-1 font-mono text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.5)] sm:h-7 sm:min-w-[1.6rem] sm:text-[13px]"
                    >
                      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/[0.06] to-transparent" />
                      <span
                        key={`${triggerKey}-${index}`}
                        className={`split-flap-char relative z-10 leading-none ${tileTextClassName}`}
                        style={{
                          animationDuration: `${FLIP_DURATION_MS}ms`,
                          animationDelay: `${delayMs}ms`,
                        }}
                      >
                        {char}
                      </span>
                      <span className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px -translate-y-1/2 bg-black/75 shadow-[0_1px_0_rgba(255,255,255,0.06)]" />
                    </span>
                  );
                }

                return (
                  <span
                    key={`cell-${index}`}
                    className="relative inline-flex min-w-[0.82ch] items-center justify-center overflow-hidden rounded-[2px] border border-white/[0.08] bg-[#0B1018]/90 px-[1.5px] py-[1.5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                  >
                    <span
                      key={`${triggerKey}-${index}`}
                      className={`split-flap-char relative z-10 leading-none ${tileTextClassName}`}
                      style={{
                        animationDuration: `${FLIP_DURATION_MS}ms`,
                        animationDelay: `${delayMs}ms`,
                      }}
                    >
                      {char}
                    </span>
                    <span className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px -translate-y-1/2 bg-black/60" />
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </span>
  );
}
