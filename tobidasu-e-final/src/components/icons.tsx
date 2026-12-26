import type { ReactNode } from "react";
import type { DancePresetId } from "@/lib/types";

function icon(children: ReactNode) {
  return function Icon({ className = "size-6" }: { className?: string }) {
    return (
      <svg
        className={`${className} shrink-0`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

export const CameraIcon = icon(
  <>
    <path d="M3 9.500a2 2 0 0 1 2-2h2.500l1.600-2.600h5.800l1.600 2.600H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <circle cx="12" cy="13.200" r="3.600" />
  </>,
);

export const AlbumIcon = icon(
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.500" />
    <path d="m4 17 5-5 4 4 2.500-2.500L20 18" />
    <circle cx="15.500" cy="8.800" r="1.200" />
  </>,
);

export const PencilIcon = icon(<path d="m4 20 1-4.500L16.500 4a2 2 0 0 1 2.800 0l.7.7a2 2 0 0 1 0 2.800L8.500 19zM14.500 6l3.500 3.500" />);

export const BackIcon = icon(<path d="m14.500 5-7 7 7 7" />);
export const NextIcon = icon(<path d="m9.500 5 7 7-7 7" />);
export const PauseIcon = icon(<path d="M8.500 5.500v13M15.500 5.500v13" />);
export const PlayIcon = icon(<path d="M8 5.500v13l10.500-6.500z" />);
export const VoiceOnIcon = icon(
  <>
    <path d="M4 5.500h16v10.500h-8.500L7 20v-4H4z" />
    <path d="M8.500 10.800h.01M12 10.800h.01M15.500 10.800h.01" />
  </>,
);
export const VoiceOffIcon = icon(
  <>
    <path d="M4 5.500h16v10.500h-8.500L7 20v-4H4z" />
    <path d="m9.500 8.500 5 4.500M14.500 8.500l-5 4.500" />
  </>,
);
export const DiceIcon = icon(
  <>
    <rect x="4" y="4" width="16" height="16" rx="3.500" />
    <path d="M8.700 8.700h.01M15.300 8.700h.01M12 12h.01M8.700 15.300h.01M15.300 15.300h.01" />
  </>,
);
export const CloseIcon = icon(<path d="m6 6 12 12M18 6 6 18" />);
export const CheckIcon = icon(<path d="m5 12.500 4.500 4.500L19 7.500" />);

export const ShareIcon = icon(<path d="M12 15V3.500M7.500 7.500 12 3l4.500 4.500M5 12v7.500h14V12" />);
export const DownloadIcon = icon(<path d="M12 3.500V15M7.500 10.500 12 15l4.500-4.500M5 15v4.500h14V15" />);

export const RotateIcon = icon(
  <>
    <path d="M19.500 12a7.500 7.500 0 1 1-2.600-5.700" />
    <path d="M17.500 2.500v4.300h-4.300" />
  </>,
);

export const TrashIcon = icon(
  <path d="M4 7h16M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10.500 11v5M13.500 11v5" />,
);

export const SoundOnIcon = icon(
  <>
    <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" />
    <path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" />
  </>,
);

export const SoundOffIcon = icon(
  <>
    <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" />
    <path d="m16 9.500 5 5M21 9.500l-5 5" />
  </>,
);

export const TiltIcon = icon(
  <>
    <rect x="8" y="4" width="8" height="15" rx="1.800" transform="rotate(14 12 12)" />
    <path d="M3.500 9.500A9 9 0 0 0 4 16M20.500 14.500A9 9 0 0 0 20 8" />
  </>,
);

export const DANCE_ICONS: Record<DancePresetId, ReturnType<typeof icon>> = {
  hop: icon(<path d="M4 20c1-7 6-7 7-1M11 19c1-13 7-13 9-1M13.500 5 16 2.500 18.500 5" />),
  twist: icon(
    <path d="M6 4.500c0 2.500 12 2.500 12 0M18 4.500c0 6-12 9-12 15M6 4.500c0 6 12 9 12 15M6 19.500c0-2.500 12-2.500 12 0M9 12h6" />,
  ),
  groove: icon(<path d="M7 3c-5 6 5 12 0 18M12.500 3c-5 6 5 12 0 18M18 3c-5 6 5 12 0 18" />),
  starburst: icon(
    <path d="m12 6 1.900 4 4.300.5-3.200 3 .9 4.300L12 15.700l-3.900 2.100.9-4.300-3.200-3 4.300-.5zM12 1.500V3M2 6l1.500 1M22 6l-1.500 1M4 21l1-1.500M20 21l-1-1.500" />,
  ),
};
