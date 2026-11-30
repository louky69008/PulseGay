"use client";

import { PROFILE_ROOMS, type ProfileRoom } from "../../lib/rooms";

type Props = {
  room: ProfileRoom | "after";
  onChange: (room: ProfileRoom | "after") => void;
};

export function RoomNavigation({ room, onChange }: Props) {
  return <nav className="app-filter" aria-label="Salons thématiques">
    <label className="field">Salon
      <select aria-label="Choisir un salon" value={room} onChange={(event) => onChange(event.target.value as Props["room"])}>
        {PROFILE_ROOMS.map((entry) => <option value={entry.id} key={entry.id}>{entry.label}</option>)}
        <option value="after">After d’After — soirées en appartement</option>
      </select>
    </label>
  </nav>;
}
