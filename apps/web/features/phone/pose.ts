import { mixViews, ramp, showing, type ScreenView } from "./screen-view";

/** How the phone is held, and how it is lit. */
export interface Pose {
  /** Tipped back, turned aside, and leaned over, in degrees. */
  tip: number;
  turn: number;
  lean: number;
  /** Its height, as a share of the height of the place it stands in. */
  size: number;
  /** 0 is a bright studio; 1 is a dark one, for the carbon-blue parts of the page. */
  night: number;
  screen: ScreenView;
  /** 1 plays the whole story over and over, instead of `screen`. */
  playing: number;
  /** 1 follows the recording on the page: the call is written down as it is heard. */
  following: number;
}

const FACING: Pose = { tip: 0, turn: 0, lean: 0, size: 1, night: 0, screen: showing("ringing"), playing: 0, following: 0 };
/** Once round: the phone turns its back on the way to Rosa's. */
const ROUND = -360;

/** Every place the phone rests on its way down the page. */
export const POSES = {
  /** Against Dana's toolbox in the picture, where it starts. */
  floor: { ...FACING, tip: -14, turn: 6, lean: 6 },
  hero: { ...FACING, tip: -8, turn: -20, lean: 5, size: 0.94, playing: 1 },
  rings: { ...FACING, tip: -10, turn: 18, lean: -5 },
  answers: { ...FACING, tip: -4, turn: -13, lean: 2, screen: showing("call", 24) },
  reads: { ...FACING, tip: -6, turn: 13, lean: -2, screen: showing("message") },
  agrees: { ...FACING, tip: -8, turn: -17, lean: 4, screen: showing("agreed") },
  listens: { ...FACING, tip: -4, turn: -15, lean: 3, night: 1, screen: showing("call"), following: 1 },
  stopped: { ...FACING, tip: -5, turn: 14, lean: -3, screen: showing("stopped") },
  rosa: { ...FACING, tip: -8, turn: ROUND - 16, lean: 5, screen: showing("rosa") },
  rest: { ...FACING, tip: -10, turn: ROUND - 20, lean: 7, night: 1, playing: 1 },
} as const satisfies Record<string, Pose>;

export type PoseName = keyof typeof POSES;

export const isPoseName = (name: string | undefined): name is PoseName => name !== undefined && Object.hasOwn(POSES, name);

/** The pose `amount` of the way from one to another. */
export function mixPoses(from: Pose, to: Pose, amount: number): Pose {
  if (amount <= 0) return from;
  if (amount >= 1) return to;
  const mix = (part: Exclude<keyof Pose, "screen">) => from[part] + (to[part] - from[part]) * amount;
  // Turning right round, the screen changes while its back is to us.
  const isRound = Math.abs(to.turn - from.turn) > 180;
  const screen = mixViews(from.screen, to.screen, isRound ? ramp(amount, 0.45, 0.55) : amount);
  return {
    tip: mix("tip"), turn: mix("turn"), lean: mix("lean"), size: mix("size"), night: mix("night"),
    playing: mix("playing"), following: mix("following"), screen,
  };
}
