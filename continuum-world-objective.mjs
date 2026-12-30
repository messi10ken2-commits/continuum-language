// The profile owns progress. A destination set in Missions may point to a
// station first; keep the actual assignment through that travel leg.
export function worldObjective(profile, locations, selected, destination) {
  if (!profile?.enabled || !Array.isArray(profile.missions)) return null;
  const options = profile.missions.filter(m => m && m.title && !m.completed && !m.locked);
  const explicit = selected && options.find(m => m.id === selected);
  const mission = explicit || options.find(m => m.location === destination);
  if (!mission) return null;
  const place = locations.find(p => p.id === mission.location);
  if (!place) return null;
  const access = profile.journey?.places?.find(p => p.id === place.id);
  if (access ? !access.unlocked : place.requires) return null;
  return {mission, place, selected: !!explicit};
}
