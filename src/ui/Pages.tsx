import type { CSSProperties } from 'react'
import { EVENT } from '../config'
import type { Rsvp } from '../layout'
import {
  CalendarIcon,
  CheckIcon,
  ChevronRight,
  Chunky,
  ClockIcon,
  CopyIcon,
  CrossIcon,
  HeartIcon,
  MapArt,
  PinIcon,
  SendIcon,
} from './bits'

/** Stagger index for the pop-in animation. */
const at = (i: number) => ({ '--i': i }) as CSSProperties

const NAME = `${EVENT.childName}\u2019s`

function Age({ size }: { size: number }) {
  return (
    <span className="age">
      <Chunky size={size} tone="red">
        {String(EVENT.age)}
      </Chunky>
      <Chunky size={size * 0.46} tone="red" className="age-suffix">
        {EVENT.ageSuffix}
      </Chunky>
    </span>
  )
}

/* 1 · Invitation ----------------------------------------------------- */

export function InvitePage({ opened, onOpen }: { opened: boolean; onOpen: () => void }) {
  return (
    <>
      <h1 className={`title ${opened ? 'is-away' : ''}`}>
        <span className="pop" style={at(0)}>
          <Chunky size={7.6}>{'You\u2019re Invited to'}</Chunky>
        </span>
        <span className="pop" style={at(1)}>
          <Chunky size={14} tone="sun">
            My Birthday
          </Chunky>
        </span>
        <span className="pop" style={at(2)}>
          <span className="tilt">
            <Chunky size={16} tone="sun">
              Party!
            </Chunky>
          </span>
        </span>
      </h1>

      <div className="dock pop" style={at(4)}>
        <button type="button" className="btn btn-blue cta" onClick={onOpen}>
          {opened ? 'Let\u2019s Party' : 'Tap to Open'}
          <ChevronRight />
        </button>
      </div>
    </>
  )
}

/* 2 · Celebration ---------------------------------------------------- */

export function CelebratePage() {
  return (
    <>
      <h2 className="title">
        <span className="pop" style={at(0)}>
          <Chunky size={7}>{'It\u2019s'}</Chunky>
        </span>
        <span className="pop" style={at(1)}>
          <Chunky size={15} tone="blue">
            {NAME}
          </Chunky>
        </span>
        <span className="pop age-line" style={at(2)}>
          <Age size={17} />
          <Chunky size={12} tone="blue">
            Birthday!
          </Chunky>
        </span>
      </h2>

      <div className="dock pop" style={at(4)}>
        <p className="ribbon">
          <span className="ribbon-body">{'Let\u2019s Celebrate Together!'}</span>
        </p>
      </div>
    </>
  )
}

/* 3 · Details -------------------------------------------------------- */

export function DetailsPage() {
  return (
    <div className="scroll-wrap">
      <div className="scroll pop" style={at(0)}>
        <div className="rod" />
        <div className="paper">
          <h2 className="paper-title">
            <span className="kicker">Join us to celebrate</span>
            <Chunky size={11} tone="blue">
              {NAME}
            </Chunky>
            <span className="age-line">
              <Age size={12.5} />
              <Chunky size={9.6} tone="blue">
                Birthday!
              </Chunky>
            </span>
          </h2>

          <ul className="rows">
            <li className="pop" style={at(2)}>
              <CalendarIcon />
              <span>{EVENT.dateLine}</span>
            </li>
            <li className="pop" style={at(3)}>
              <ClockIcon />
              <span>{EVENT.timeLine}</span>
            </li>
            <li className="pop" style={at(4)}>
              <PinIcon />
              <span>{EVENT.venueLine}</span>
            </li>
          </ul>

          <p className="note pop" style={at(5)}>
            {EVENT.note} <HeartIcon />
          </p>
        </div>
        <div className="rod" />
      </div>
    </div>
  )
}

/* 4 · RSVP ----------------------------------------------------------- */

interface RsvpPageProps {
  rsvp: Rsvp
  copied: boolean
  onAnswer: (answer: Rsvp) => void
  onSend: () => void
  onCopy: () => void
}

export function RsvpPage({ rsvp, copied, onAnswer, onSend, onCopy }: RsvpPageProps) {
  return (
    <>
      <div className="rsvp-top">
        <div className="pop" style={at(0)}>
          <div className="sign">
            <span className="rope rope-l" />
            <span className="rope rope-r" />
            <h2 className="plank">
              <Chunky size={13} tone="wood" weight={0.07}>
                RSVP
              </Chunky>
            </h2>
          </div>
        </div>

        <p className="rsvp-ask pop" style={at(1)}>
          <Chunky size={5.1}>Kindly confirm your presence</Chunky>
          <Chunky size={5.1}>{`by ${EVENT.rsvpBy}`}</Chunky>
        </p>

        {rsvp === null ? (
          <div className="rsvp-actions">
            <div className="pop" style={at(2)}>
              <button type="button" className="btn btn-green wide" onClick={() => onAnswer('yes')}>
                <CheckIcon />
                {'I\u2019ll Be There!'}
              </button>
            </div>
            <div className="pop" style={at(3)}>
              <button type="button" className="btn btn-red wide" onClick={() => onAnswer('no')}>
                <CrossIcon />
                {'Can\u2019t Make It'}
              </button>
            </div>
          </div>
        ) : (
          <div className={`reply reply-${rsvp}`} role="status">
            <h3>{rsvp === 'yes' ? 'Yay! See you there!' : 'We\u2019ll miss you!'}</h3>
            <p>
              {rsvp === 'yes'
                ? `One more step: send your reply so ${EVENT.childName}\u2019s family knows.`
                : `Send your reply so ${EVENT.childName}\u2019s family knows.`}
            </p>
            <div className="reply-actions">
              <button type="button" className="btn btn-blue small" onClick={onSend}>
                <SendIcon />
                Send Reply
              </button>
              <button
                type="button"
                className="btn btn-ghost small btn-icon"
                onClick={onCopy}
                aria-label={copied ? 'Copied reply message' : 'Copy reply message'}
                title={copied ? 'Copied!' : 'Copy reply'}
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
              </button>
              <button type="button" className="btn btn-ghost small" onClick={() => onAnswer(null)}>
                Change
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="findus pop" style={at(4)}>
        <Chunky size={5.6}>Find Us Here</Chunky>
        <a
          className="map"
          href={EVENT.mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${EVENT.venueLine} in Google Maps (new tab)`}
        >
          <MapArt />
          <span className="map-chip">Open map</span>
        </a>
      </div>
    </>
  )
}
