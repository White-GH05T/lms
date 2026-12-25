import { useMemo, useState } from 'react'
import { encode } from 'uqr'

/** Draws the code as a picture that can be saved and put in an advert. */
function qrPicture(text: string) {
  const { data, size } = encode(text, { ecc: 'M', border: 4 })
  const cell = Math.ceil(1000 / size)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * cell
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#fff'
  pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = '#000'
  data.forEach((row, y) => row.forEach((dark, x) => { if (dark) pen.fillRect(x * cell, y * cell, cell, cell) }))
  return canvas.toDataURL('image/png')
}

/** The QR code and link that open the register page of this site. */
export function Invite() {
  const link = `${location.origin}/register`
  const picture = useMemo(() => qrPicture(link), [link])
  const [copied, setCopied] = useState(false)
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  return (
    <section>
      <h2>Invite parents</h2>
      <div className="sheet invite">
        <img src={picture} width={180} height={180} alt="QR code that opens the register page" />
        <div className="form">
          {local && <p className="problem">This code only works on this computer. For your ad, open this page on your real website.</p>}
          <p>Put the QR code and the link in your ad. People who see the ad on their own phone can’t scan it, so they need the link.</p>
          <p className="message">{link}</p>
          <p>
            <a className="button" href={picture} download="register-qr-code.png">Save QR code</a>{' '}
            <button className="button light" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy link'}</button>
          </p>
        </div>
      </div>
    </section>
  )
}
