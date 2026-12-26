import type { Bounds, Place } from './geo';

export type PlanMapProps = {
  /** Where the map starts */
  centre: Place;
  /** The route that was found */
  line: Place[];
  /** Show which way it goes */
  arrows: boolean;
  /** The drawing it should follow */
  outline: Place[];
  pins: Place[];
  /** Where you are */
  here: Place | null;
  /** Zoom to these whenever they change */
  fit: Place[] | null;
  /** Fingers draw instead of moving the map */
  drawing: boolean;
  onTap: (place: Place) => void;
  onMove: (bounds: Bounds) => void;
  onDraw: (line: Place[], done: boolean) => void;
};
