import { useState, type CSSProperties, type ReactNode } from 'react';
import { addExampleRuns } from './exampleRuns.web';
import { getMusic, nextSong, previousSong, togglePlay } from '../music';
import type { HeadsetButton } from '../lib/gestures';
import { lockPhone, pressHeadset, wakePhone } from './phone.web';
import { setSimulator, useSimulator } from './simulator.web';
import { clearStorage } from './sqlite.web';

/** PC version only: the phone, and controls for what a phone would normally sense. */
export function Frame({ children }: { children: ReactNode }) {
  const sim = useSimulator();
  const [note, setNote] = useState('');
  const [handsNote, setHandsNote] = useState('');
  const headphones = async (key: HeadsetButton, times = 1, hold = false) => {
    for (let i = 0; i < times; i++) {
      if (i) await new Promise((r) => setTimeout(r, 200));
      if (pressHeadset(key, hold)) {
        setHandsNote('The app got this press.');
      } else if (!getMusic().queue.length) {
        return setHandsNote('Nothing is using this button.');
      } else {
        if (!hold) ({ playPause: togglePlay, next: nextSong, previous: previousSong })[key]();
        setHandsNote('This press went straight to the music.');
      }
    }
  };
  return (
    <div style={page}>
      <div style={phone}>{children}</div>
      <aside style={panel}>
        <h1 style={{ font: '600 20px system-ui', margin: '0 0 4px' }}>Sanderling on PC</h1>
        <p style={small}>
          Everything here is the real app. Only the GPS and the steps are pretend: a runner on a loop around the Copenhagen lakes, or on the route you plan.
        </p>
        <Choice
          title="Runner"
          value={sim.speed}
          options={[[0, 'Standing'], [1.4, 'Walking'], [2.8, 'Running'], [4.2, 'Fast']]}
          onChoose={(speed) => setSimulator({ speed })}
        />
        <Choice
          title="Time"
          value={sim.rate}
          options={[[1, 'Normal'], [10, '10× faster'], [60, '60× faster']]}
          onChoose={(rate) => setSimulator({ rate })}
        />
        <Choice
          title="GPS signal"
          value={sim.signal}
          options={[['good', 'Good'], ['weak', 'Weak'], ['lost', 'Lost']]}
          onChoose={(signal) => setSimulator({ signal })}
        />
        <Choice
          title="On a planned route"
          value={sim.astray ? 1 : 0}
          options={[[0, 'Follow it'], [1, 'Take a wrong street']]}
          onChoose={(v) => setSimulator({ astray: v === 1 })}
        />
        <h2 style={heading}>Without looking</h2>
        <button
          style={button(false)}
          onClick={() => setHandsNote(lockPhone() ? 'Locked. The big button shows during a run.' : 'A real phone would now show its normal lock screen.')}
        >
          Lock the phone
        </button>
        <button
          style={button(false)}
          onClick={() => {
            wakePhone();
            setHandsNote('The screen came on. With the power button setting on, it now listens.');
          }}
        >
          Wake with the power button
        </button>
        <p style={small}>Headphones</p>
        <button style={button(false)} onClick={() => headphones('playPause')}>Play/pause</button>
        <button style={button(false)} onClick={() => headphones('playPause', 2)}>Twice</button>
        <button style={button(false)} onClick={() => headphones('playPause', 3)}>Three times</button>
        <button style={button(false)} onClick={() => headphones('playPause', 1, true)}>Hold</button>
        <button style={button(false)} onClick={() => headphones('next')}>Hold volume up (next)</button>
        <button style={button(false)} onClick={() => headphones('previous')}>Hold volume down (previous)</button>
        <p style={small}>{handsNote}</p>
        <h2 style={heading}>Saved runs</h2>
        <button
          style={button(false)}
          onClick={() => {
            setNote('Adding…');
            setTimeout(() => setNote(`${addExampleRuns()} example runs added. Open Runs or Progress to see them.`), 30);
          }}
        >
          Add example runs
        </button>
        <button style={button(false)} onClick={() => window.confirm('Delete all runs and settings on this PC?') && clearStorage()}>
          Start over
        </button>
        <p style={small}>{note}</p>
        <p style={small}>
          Not possible here: a real locked screen, deleting songs, battery use, real GPS accuracy, music in one ear, and finding the songs on your phone. Voice commands need Chrome or Edge.
        </p>
      </aside>
    </div>
  );
}

function Choice<T extends string | number>({ title, value, options, onChoose }: {
  title: string;
  value: T;
  options: [T, string][];
  onChoose: (value: T) => void;
}) {
  return (
    <>
      <h2 style={heading}>{title}</h2>
      {options.map(([v, label]) => (
        <button key={label} aria-pressed={v === value} style={button(v === value)} onClick={() => onChoose(v)}>
          {label}
        </button>
      ))}
    </>
  );
}

const page: CSSProperties = {
  height: '100vh', overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'center',
  justifyContent: 'center', padding: 20, boxSizing: 'border-box', background: '#8b8d90', color: '#111', font: '15px system-ui',
};
/** The Redmi 14C shows about 360 × 820. */
const phone: CSSProperties = {
  width: 360, height: 'min(820px, calc(100vh - 60px))', flex: 'none', display: 'flex', position: 'relative',
  overflow: 'hidden', borderRadius: 28, border: '8px solid #111',
};
const panel: CSSProperties = { width: 300, background: '#fff', borderRadius: 12, padding: 20, boxSizing: 'border-box' };
const small: CSSProperties = { margin: '8px 0', color: '#555', lineHeight: 1.45 };
const heading: CSSProperties = { font: '600 15px system-ui', margin: '18px 0 6px' };
const button = (on: boolean): CSSProperties => ({
  font: 'inherit', padding: '7px 12px', margin: '0 6px 6px 0', borderRadius: 6, cursor: 'pointer',
  border: '1px solid #111', background: on ? '#111' : '#fff', color: on ? '#fff' : '#111',
});
