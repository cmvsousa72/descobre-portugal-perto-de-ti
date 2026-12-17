/** Operators and local businesses, registered or editorial, as opposed to public places. */
export function isPartner(place: Place): boolean {
  return place.partner === true || (place.type === "paid" && !place.inventory);
}
