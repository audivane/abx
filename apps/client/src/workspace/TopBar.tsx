import { useRef, type JSX, type ReactNode } from "react";

import {
  ThemeSwitcher,
  type ThemePreference,
} from "./ThemeSwitcher.js";

export type WorkspaceView = "setup" | "listen" | "evidence";

/**
 * done: the step's work is finished and it can be revisited (✓).
 * current: the visible step.
 * available: reachable but not finished.
 * locked: nothing to show yet; the step cannot be opened.
 */
export type StepState = "done" | "current" | "available" | "locked";

export interface StepDescriptor {
  readonly view: WorkspaceView;
  readonly label: string;
  readonly state: StepState;
  /** Why a locked step cannot be opened yet. */
  readonly lockedReason?: string;
}

function BrandMark(): JSX.Element {
  return (
    <svg viewBox="0 0 256 256" width="26" height="26" aria-hidden="true">
      <path d="M139.57 128.02Q128.11 93.63 114.54 79.54Q114.1 75.92 112.4 72.68Q110.69 69.45 107.96 67.03Q105.22 64.61 101.8 63.31Q98.39 62.02 94.73 62.02Q91.37 62.02 88.2 63.12Q85.02 64.22 82.38 66.3Q79.74 68.38 77.93 71.21Q76.12 74.03 75.33 77.3Q60.71 88.89 47.09 118.32Q33.63 147.41 28.2 147.41Q25.77 147.41 23.53 148.33Q21.29 149.26 19.57 150.98Q17.86 152.69 16.93 154.94Q16 157.18 16 159.6Q16 162.03 16.93 164.27Q17.86 166.51 19.57 168.23Q21.29 169.94 23.53 170.87Q25.77 171.8 28.2 171.8Q49.22 171.8 69.23 128.56Q78.67 108.17 85.88 99.87Q86.91 100.38 87.99 100.77Q89.07 101.15 90.19 101.42Q91.3 101.68 92.44 101.81Q93.58 101.94 94.73 101.94Q95.64 101.94 96.55 101.86Q97.45 101.78 98.35 101.61Q99.24 101.45 100.12 101.2Q101 100.95 101.85 100.63Q108.03 110.55 116.43 135.74Q135.84 193.98 161.27 193.98Q185.29 193.98 208.08 158.8Q221.2 138.53 227.8 138.53Q230.23 138.53 232.47 137.61Q234.71 136.68 236.43 134.96Q238.14 133.25 239.07 131Q240 128.76 240 126.34Q240 123.91 239.07 121.67Q238.14 119.43 236.43 117.71Q234.71 116 232.47 115.07Q230.23 114.14 227.8 114.14Q207.94 114.14 187.6 145.54Q172.03 169.58 161.27 169.58Q153.43 169.58 139.57 128.02Z" />
    </svg>
  );
}

export function Stepper(props: {
  readonly steps: readonly StepDescriptor[];
  readonly onSelect: (view: WorkspaceView) => void;
}): JSX.Element {
  return (
    <nav className="stepper" aria-label="Workspace steps">
      <ol>
        {props.steps.map((step, index) => (
          <li key={step.view} className="step-item">
            {index > 0 ? <span className="step-sep" aria-hidden="true" /> : null}
            <button
              type="button"
              className="step"
              data-tab={step.view}
              data-state={step.state}
              aria-current={step.state === "current" ? "step" : undefined}
              aria-disabled={step.state === "locked" ? "true" : undefined}
              aria-describedby={
                step.state === "locked" ? `step-${step.view}-locked` : undefined
              }
              title={step.state === "locked" ? step.lockedReason : undefined}
              onClick={() => {
                if (step.state !== "locked") props.onSelect(step.view);
              }}
            >
              <span className="step-n" aria-hidden="true">
                {step.state === "done" ? "✓" : index + 1}
              </span>
              <span className="step-label">{step.label}</span>
            </button>
            {step.state === "locked" ? (
              <span className="sr-only" id={`step-${step.view}-locked`}>
                {step.lockedReason ?? "Not available yet"}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function TopBar(props: {
  readonly brandHref: string | null;
  readonly steps: readonly StepDescriptor[];
  readonly onSelectStep: (view: WorkspaceView) => void;
  readonly themePreference: ThemePreference;
  readonly onThemeChange: (next: ThemePreference) => void;
  readonly about: ReactNode;
}): JSX.Element {
  const aboutRef = useRef<HTMLDialogElement | null>(null);
  const aboutButtonRef = useRef<HTMLButtonElement | null>(null);
  const brandContent = (
    <>
      <span className="brand-mark">
        <BrandMark />
      </span>
      <span className="brand-name">
        <svg viewBox="-37 -1443 12490 1485" role="img" aria-label="Audivane ABX">
          <path d="M347.6 -485.4V-583.7H1015.5V-485.4ZM1287.8 -95.8 1436.1 -40V0H895.6V-40L1066.5 -93.8L615 -1168L673.4 -1168.3L250.1 -94L411.6 -40V0H-17.1V-40L135.9 -94.1L654.5 -1359.3H747.5Z M1740.1 -287.9Q1740.1 -231.5 1755.8 -198.5Q1771.5 -165.5 1808.9 -151Q1846.3 -136.5 1910.7 -136.5Q1974.6 -136.5 2033.1 -159.1Q2091.6 -181.8 2117.9 -217.2L2155.5 -177.5Q2101.2 -119.4 2055.7 -80.8Q2010.1 -42.1 1968.4 -19.6Q1926.7 2.9 1884.2 12.4Q1841.8 21.9 1793 21.9Q1669.7 21.9 1610.9 -55.3Q1552.1 -132.5 1552.1 -287.7V-755.5L1413.9 -815.7V-858L1750.3 -878L1740.1 -760.7ZM2113.1 17.3 2096.3 -171V-757.4L1963.8 -815.7V-858L2297.1 -878L2285.3 -758.7V-147.5Q2295.1 -136.9 2310 -126.8Q2325 -116.8 2342.8 -107.5Q2360.6 -98.1 2378.8 -91.3Q2397 -84.5 2414.1 -80.9V-48.6L2136.4 17.3Z M3191.6 -605.5Q3191.6 -687.9 3138.1 -742.3Q3084.6 -796.7 2981.9 -796.7Q2901 -796.7 2843.8 -755.2Q2786.5 -713.6 2757 -634.3Q2727.5 -555 2727.5 -441.6Q2727.5 -330.4 2760.1 -254.4Q2792.8 -178.5 2851.2 -140Q2909.6 -101.5 2987.5 -101.5Q3055.6 -101.5 3119.8 -122.9Q3184 -144.4 3244.3 -191L3244.8 -116.2Q3177 -74 3128.4 -46.7Q3079.8 -19.3 3041.9 -4.5Q3004 10.4 2971.3 16.2Q2938.7 22 2903.8 22Q2779.2 22 2693.4 -29.8Q2607.6 -81.7 2563.7 -174.2Q2519.8 -266.7 2519.8 -386.9Q2519.8 -505.3 2558.7 -597.4Q2597.7 -689.5 2665.4 -753.5Q2733.1 -817.4 2819.7 -850.8Q2906.3 -884.2 3001.8 -884.2Q3051.6 -884.2 3098.9 -876.2Q3146.2 -868.2 3196.4 -851.6Q3246.6 -835.1 3304.1 -807.1L3191.6 -762.4V-1225.7Q3178.7 -1241.9 3159.2 -1256Q3139.6 -1270.1 3114.3 -1283.6Q3089 -1297.1 3058.1 -1310.4V-1336L3368.8 -1423.4H3391.2L3379.8 -1245.6V-147.5Q3389.6 -136.9 3404.6 -126.8Q3419.5 -116.8 3437.4 -107.5Q3455.2 -98.1 3473.3 -91.3Q3491.5 -84.5 3508.6 -80.9V-48.6L3232.9 19.2H3209.6L3191.6 -135.5Z M3814.6 -1156.5Q3755.3 -1156.5 3718.1 -1195.2Q3680.9 -1233.9 3680.9 -1290.3Q3680.9 -1346.4 3718.1 -1384.7Q3755.3 -1423 3814.6 -1423Q3874.4 -1423 3911.4 -1384.7Q3948.5 -1346.4 3948.5 -1290.3Q3948.5 -1233.9 3911.4 -1195.2Q3874.4 -1156.5 3814.6 -1156.5ZM3924.5 -884.5 3917 -707.5V-86.3L4061.6 -37.6V0H3586.4V-37.6L3728.8 -86.4V-685.1Q3716.8 -699.1 3694.4 -714.2Q3672 -729.4 3644.1 -743.8Q3616.2 -758.3 3586.4 -768.5V-801.5L3898.9 -884.5Z M4971.8 -781 4646.2 16.2H4562.8L4191.9 -771.6L4069.5 -819.2V-862.2H4521V-818.8L4396.1 -778.1L4677.7 -169.9L4644.5 -169.1L4879.1 -781.3L4754.8 -818.8V-862.2H5076.8V-818.8Z M5654.7 -547.2 5667.2 -472.7Q5559.6 -447.5 5491.4 -421.5Q5423.3 -395.5 5385.5 -367.9Q5347.7 -340.4 5333.1 -309.3Q5318.5 -278.3 5318.5 -241.4Q5318.5 -174.1 5355.4 -139.9Q5392.2 -105.8 5446.5 -105.8Q5489 -105.8 5524 -127.6Q5559 -149.4 5579.9 -185.4Q5600.8 -221.3 5600.8 -263.5V-633.3Q5600.8 -702 5564.8 -742.7Q5528.9 -783.3 5447.8 -783.3Q5417.5 -783.3 5380.6 -775Q5343.6 -766.7 5310.3 -750.3L5356.2 -802.8Q5352 -765.4 5345.9 -734.4Q5339.8 -703.4 5332 -681.4Q5324.2 -659.4 5313 -647.2Q5297 -629.8 5271.4 -620.7Q5245.8 -611.5 5219.1 -611.5Q5184 -611.5 5164.1 -626.6Q5144.2 -641.7 5144.2 -666.4Q5144.2 -701.1 5177.4 -738Q5210.5 -775 5265.7 -806.6Q5320.8 -838.3 5388.7 -857.8Q5456.6 -877.3 5526.8 -877.3Q5623.1 -877.3 5680.9 -848Q5738.6 -818.7 5763.8 -763.7Q5789 -708.6 5789 -631.3V-177.8Q5789 -148.6 5797.5 -129.3Q5805.9 -110 5822.3 -100.3Q5838.6 -90.5 5863 -90.5Q5885.1 -90.5 5910.6 -98.9Q5936.1 -107.2 5961 -122.4V-71.7Q5915.5 -25.5 5865.2 -2.5Q5814.9 20.5 5771 20.5Q5716.4 20.5 5679.5 -2.6Q5642.5 -25.7 5624.1 -68.5Q5605.7 -111.3 5605 -168.8L5612.1 -176.4Q5597.2 -115.8 5561 -71.3Q5524.9 -26.8 5474.8 -2.4Q5424.7 22 5366.8 22Q5263.7 22 5197.4 -34.7Q5131 -91.5 5131 -200.3Q5131 -256.2 5153.5 -302.2Q5176 -348.1 5233.2 -388.8Q5290.5 -429.5 5393 -468.2Q5495.5 -506.8 5654.7 -547.2Z M6332.5 -694.8V-84.4L6472.3 -37.6V0H6002V-37.6L6144.3 -86.4V-672Q6126.2 -693.2 6094.8 -710.8Q6063.3 -728.5 6001.8 -750.1V-778.4L6273.1 -884.5H6297.1ZM6586 -37.6 6725.8 -84.4V-563.1Q6725.8 -614.8 6705 -651.3Q6684.2 -687.8 6643 -707Q6601.8 -726.2 6541.3 -726.2Q6468.2 -726.2 6406.1 -700.7Q6344.1 -675.1 6316.3 -638.8L6277.8 -673.3Q6334.8 -734.3 6383.9 -775.1Q6433 -815.9 6478.3 -839.7Q6523.7 -863.5 6570.3 -873.8Q6616.9 -884.1 6668.2 -884.1Q6793.3 -884.1 6853.7 -805.7Q6914 -727.2 6914 -559.4V-86.4L7058.3 -37.6V0H6586Z M7560 -884.2Q7662.9 -884.2 7737.2 -839.5Q7811.5 -794.8 7855.2 -709.6Q7899 -624.4 7909.1 -502.6H7289.5L7291.1 -574.7L7802.1 -599L7714 -553.3Q7707.9 -630.1 7687.9 -685.6Q7667.9 -741.1 7632.3 -771.1Q7596.7 -801.1 7541.9 -801.1Q7479.1 -801.1 7431.2 -765.8Q7383.3 -730.5 7356.4 -658.8Q7329.4 -587.1 7329.4 -477.2Q7329.4 -365.8 7371.3 -286.1Q7413.2 -206.5 7488.7 -164Q7564.1 -121.4 7665.1 -121.4Q7704.8 -121.4 7742 -130.8Q7779.1 -140.2 7815.5 -159.6Q7851.9 -178.9 7886.9 -208L7914.6 -174.9Q7862.7 -110.7 7807.7 -66.6Q7752.7 -22.6 7691.1 -0.3Q7629.6 22 7558.4 22Q7437.1 22 7343.8 -35.3Q7250.4 -92.6 7197.5 -192Q7144.6 -291.4 7144.6 -418.3Q7144.6 -545.9 7193.9 -651.8Q7243.2 -757.6 7336.3 -820.9Q7429.4 -884.2 7560 -884.2Z" />
          <path className="brand-product" d="M8689.6 -485.4V-583.7H9357.5V-485.4ZM9629.8 -95.8 9778.1 -40V0H9237.6V-40L9408.5 -93.8L8957 -1168L9015.4 -1168.3L8592.1 -94L8753.6 -40V0H8324.9V-40L8477.9 -94.1L8996.5 -1359.3H9089.5Z M10105.9 -1242.1 10113.7 -1343.3H10466.4Q10616.3 -1343.3 10709.5 -1301.8Q10802.7 -1260.3 10846 -1188.7Q10889.3 -1117.1 10889.3 -1027Q10889.3 -902.1 10806 -817.1Q10722.7 -732 10580.4 -718.9L10584.4 -733.9Q10763.7 -723.6 10867.1 -631.7Q10970.5 -539.8 10970.5 -399.1Q10970.5 -284.7 10918.5 -194.3Q10866.4 -103.9 10755.9 -51.9Q10645.5 0 10468.2 0H10114.7L10107.1 -101.3H10430.4Q10530.3 -101.3 10602 -131.8Q10673.7 -162.3 10712.3 -226.7Q10751 -291 10751 -391.3Q10751 -471.1 10718.1 -532.2Q10685.3 -593.3 10616.7 -627.8Q10548.1 -662.3 10439.9 -662.3H10106.1L10105.9 -763.5H10426.7Q10544.3 -763.5 10612.7 -825.3Q10681 -887.2 10681 -1011.4Q10681 -1080.1 10650.6 -1131.8Q10620.1 -1183.4 10557.9 -1212.7Q10495.7 -1242.1 10400.8 -1242.1ZM9838.2 0V-40L9992.9 -93.7V-1249.7L9838.2 -1303.2V-1343.3H10201.1V0Z M11701 -643.5 11271.6 -94 11431.3 -40.1V0H11003.2V-40.1L11155.1 -94.1L11648.9 -706.2L11703.2 -750.8L12082.8 -1249.3L11922.9 -1303.3V-1343.3H12351.2V-1303.3L12199.3 -1249.2L11754.3 -686.4ZM12038.4 -93.9 11654.6 -613.2 11627 -641.1 11180.1 -1247.5 11031.8 -1303.3V-1343.3H11597.3V-1303.3L11426.5 -1249.5L11760.8 -790.5L11790 -760.8L12284.9 -95.9L12433.2 -40V0H11867.5V-40Z" />
        </svg>
      </span>
    </>
  );
  return (
    <header className="topbar">
      {props.brandHref !== null ? (
        <a
          className="brand"
          href={props.brandHref}
          aria-label="Audivane home"
          title="Back to the Audivane website"
        >
          {brandContent}
        </a>
      ) : (
        <div className="brand">{brandContent}</div>
      )}
      <Stepper steps={props.steps} onSelect={props.onSelectStep} />
      <div className="topbar-tools">
        <span className="local-badge">Local, nothing uploaded</span>
        <ThemeSwitcher
          preference={props.themePreference}
          onChange={props.onThemeChange}
        />
        <button
          type="button"
          ref={aboutButtonRef}
          className="icon-button"
          aria-label="About and diagnostics"
          title="About and diagnostics"
          aria-haspopup="dialog"
          onClick={() => aboutRef.current?.showModal()}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
            <circle
              cx="8"
              cy="8"
              r="6.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M8 7v4.5M8 4.6v.1"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      <dialog
        className="about-dialog"
        ref={aboutRef}
        aria-labelledby="about-heading"
        onClose={() => aboutButtonRef.current?.focus()}
        onClick={(event) => {
          // A click on the backdrop (the dialog box itself, outside its
          // content wrapper) closes the dialog.
          if (event.target === event.currentTarget) aboutRef.current?.close();
        }}
      >
        <div className="about-body">
          <div className="about-head">
            <h2 id="about-heading">About and diagnostics</h2>
            <button
              type="button"
              className="ghost small"
              onClick={() => aboutRef.current?.close()}
            >
              Close
            </button>
          </div>
          {props.about}
        </div>
      </dialog>
    </header>
  );
}
