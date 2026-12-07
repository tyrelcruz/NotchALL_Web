"use client";

import { ScreenSwitcher } from "./media/ScreenSwitcher";
import { LiveNotch } from "./media/LiveNotch";
import { Tilt } from "./media/Tilt";
import { HERO_FRAME } from "./media/Screen";
import { heroShots } from "@/lib/shots";

/**
 * Desktop: the real app, live, to click (its screen tilts up as you scroll: LiveNotch). Phones: the same app captured
 * (a 1080-wide screen is too small to use there), tilting the same way.
 */
export function HeroDevice() {
  return (
    <div className="mx-auto w-full max-w-[1080px]">
      <div className="hidden md:block">
        <LiveNotch />
      </div>
      <div className="md:hidden">
        <Tilt>
          {/* the first capture is the phone's largest paint: fetched first, and held until the visitor moves */}
          <ScreenSwitcher items={heroShots} interval={3800} frame={HERO_FRAME} fetchPriority="high" waitForVisitor />
        </Tilt>
      </div>
    </div>
  );
}
