import OrlandoRadar from './OrlandoRadar'
import { Cat, MessageSquareText, Mic } from 'lucide-react'
import './GuestPanels.css'

type GuestPanelsProps = {
  message: string
  catCare: string
  guestInfo: string
  alexaCommands: string
}

function GuestPanels({
  message,
  catCare,
  alexaCommands,
}: GuestPanelsProps) {
  return (
    <>
      <section className="guest-main-panel">
        <div className="guest-column">
          <h2 className="guest-icon-title">
            <MessageSquareText size={30} strokeWidth={2} />
            <span>Message Board</span>
          </h2>
          <div className="guest-content">
            {message || 'No messages at this time.'}
          </div>
        </div>

        <div className="guest-column">
          <h2 className="guest-icon-title">
            <Cat size={30} strokeWidth={2} />
            <span>Cat Care</span>
          </h2>
          <div className="guest-content">
            {catCare || 'Cat care instructions coming soon.'}
          </div>
        </div>
      </section>

      <section className="bottom guest-bottom">
        <div className="panel radar-panel">
          <OrlandoRadar />
        </div>

        <div className="panel guest-alexa-panel">
          <h2 className="guest-icon-title">
            <Mic size={30} strokeWidth={2} />
            <span>Alexa Commands</span>
          </h2>
          <div className="guest-content">
            {alexaCommands || 'No Alexa commands listed.'}
          </div>
        </div>
      </section>
    </>
  )
}

export default GuestPanels
