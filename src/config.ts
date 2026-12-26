/**
 * Everything a host would want to change lives here.
 */
export const EVENT = {
  childName: 'Aarav',
  age: 5,
  ageSuffix: 'th',
  dateLine: 'Saturday, 20th Dec 2027',
  timeLine: '5:00 PM Onwards',
  venueLine: 'The Palm Pavilion, Goa',
  rsvpBy: '15th Dec 2027',
  note: 'Your presence will make my birthday even more special!',
  /** Opens when a guest taps the map. Swap for an exact Google Maps pin link. */
  mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('The Palm Pavilion, Goa')}`,
  /**
   * Host's WhatsApp number: digits only, with country code (e.g. "919876543210").
   * Leave empty and guests pick who to send their reply to.
   */
  hostWhatsApp: '',
}

export function replyText(answer: 'yes' | 'no') {
  const party = `${EVENT.childName}'s ${EVENT.age}${EVENT.ageSuffix} Birthday`
  return answer === 'yes'
    ? `Yes, we'll be there for ${party} on ${EVENT.dateLine}! Can't wait.`
    : `Sorry, we can't make it to ${party} on ${EVENT.dateLine}. Wishing ${EVENT.childName} a very happy birthday!`
}
