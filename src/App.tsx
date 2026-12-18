import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cameraPresets, createLandscape, initialProgress, moonImage, moonOpacity, type CameraPreset } from './GardenScene'
import { flowerImage, flowerSpecies } from './MeadowFlowers'
import { nightPause, skyPattern } from './SkyFireflies'

const glass = 'border border-white/[.22] bg-white/[.08] text-white shadow-[0_8px_28px_#05081855,inset_0_1px_0_#ffffff25]'
const dockGlass = `${glass} backdrop-blur-[10px]`
const control = `${glass} grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/20 disabled:opacity-60`
const phases = [
  { name: 'Golden Hour', icon: 'sun', value: 0 },
  { name: 'Dusk', icon: 'sunset', value: initialProgress },
  { name: 'Starry Night', icon: 'moon', value: 1 },
] as const
const icons = {
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/></>,
  sunset: <path d="M3 17h18M6 21h12M8 14a4 4 0 1 1 8 0M12 3v2M4.5 7.5 6 9m13.5-1.5L18 9"/>,
  moon: <><path d="M20.5 15.1A8.8 8.8 0 0 1 8.9 3.5a8.8 8.8 0 1 0 11.6 11.6Z"/><path d="M16.5 3.2v4.6m-2.3-2.3h4.6"/></>,
  play: <path d="m9 5 11 7-11 7Z" fill="currentColor"/>,
  pause: <path d="M9 5v14m6-14v14" strokeWidth="3"/>,
  sparkle: <path d="M12 3c.8 5.6 3.4 8.2 9 9-5.6.8-8.2 3.4-9 9-.8-5.6-3.4-8.2-9-9 5.6-.8 8.2-3.4 9-9Z"/>,
  minus: <path d="M5 12h14"/>,
  plus: <path d="M5 12h14m-7-7v14"/>,
}
function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}

function clock(progress: number) {
  const t = 19 * 60 + 14 + Math.round(progress * 81)
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

const skyline = [
  'M0 727 96 707 151 714 240 674 291 700 352 711 423 723 493 698 549 704 622 672 672 700 709 702 791 724 872 697 930 680 995 706 1083 721 1138 698 1206 674 1268 705 1310 707 1440 729V900H0Z',
  'M0 751Q64 717 146 744T294 754Q370 749 422 723Q459 706 501 724T603 759Q674 779 735 754T836 737Q895 760 952 741T1053 736Q1125 771 1215 747T1440 734V900H0Z',
]
const fallbackBeds = [
  [510,884,58],[813,896,62],[629,844,39],[369,864,49],[1000,864,48],
  [864,819,26],[1047,886,57],[1173,896,56],[568,891,57],[723,829,36],
  [840,860,47],[614,875,53],[951,852,44],[768,847,22],[459,846,43],
]
const fallbackBlooms = flowerSpecies.flatMap((flower,i) => {
  const [x,y,size]=fallbackBeds[i]
  return Array.from({length:i===5?7:11},(_,j)=>{
    const scale=size*(.58+((i*23+j*19)%31)/67)
    return {id:flower.id,key:`${flower.id}-${j}`,href:flowerImage(flower.id),x:x+(j-5)*scale*.47+Math.sin(j*11.4)*12,
      y:y+(j%4)*3-scale,width:scale*flower.ratio,height:scale}
  })
}).sort((a,b)=>a.y+a.height-b.y-b.height)

function LandscapeFallback({ phase, progress, moonFailed, onMoonError, missingFlowers, onFlowerError }: {
  phase: number; progress: number; moonFailed: boolean; onMoonError: () => void; missingFlowers:string[]; onFlowerError:(id:string)=>void
}) {
  const palette = [
    ['#4b7890','#b7a693','#f8cb8e','#727580','#4b6270','#445741','#263820'],
    ['#202c4d','#82627a','#dfa193','#6f6079','#4e4b69','#384d45','#1a302b'],
    ['#080e25','#283c60','#61728e','#3a4864','#253651','#1a3436','#0d2428'],
  ][phase]
  return <svg aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full">
    <defs>
      <linearGradient id="valley-sky" x2="0" y2="100%"><stop stopColor={palette[0]}/><stop offset=".54" stopColor={palette[1]}/><stop offset=".78" stopColor={palette[2]}/></linearGradient>
      <linearGradient id="valley-floor" x2="0" y2="100%"><stop stopColor={palette[5]}/><stop offset="1" stopColor={palette[6]}/></linearGradient>
      <linearGradient id="pond-sky" x2="0" y2="100%"><stop stopColor={palette[2]}/><stop offset=".76" stopColor={palette[1]}/><stop offset="1" stopColor={palette[6]}/></linearGradient>
      <radialGradient id="valley-glow"><stop stopColor="#ffd094" stopOpacity=".27"/><stop offset="1" stopColor="#ffd094" stopOpacity="0"/></radialGradient>
      <radialGradient id="photo-halo"><stop stopColor="#a9c4f4" stopOpacity=".18"/><stop offset="1" stopColor="#a9c4f4" stopOpacity="0"/></radialGradient>
      <radialGradient id="photo-edge"><stop offset=".97" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/></radialGradient>
      <mask id="lunar-edge" maskUnits="userSpaceOnUse" x="-27" y="-27" width="54" height="54" style={{ maskType: 'alpha' }}><circle r="22" fill="url(#photo-edge)"/></mask>
    </defs>
    <path d="M0 0h1440v900H0z" fill="url(#valley-sky)"/>
    {phase > 0 && Array.from({ length: 255 }, (_, i) => <circle key={i} cx={(i * 1331) % 1439} cy={18 + (i * i * 131 + i * 219) % 628} r={i % 19 === 0 ? 1.08 : .58} fill={['#dce8ff','#cadfff','#fff0d0'][i%3]} opacity={(phase === 2 ? .55 : .18) * (.28+(i%9)*.08)}/>)}
    {phase === 0 && <><circle cx="460" cy="600" r="88" fill="url(#valley-glow)"/><circle cx="460" cy="600" r="19" fill="#fff0bd"/></>}
    {!moonFailed &&
      <g transform="translate(898 207)" opacity={moonOpacity(progress)}>
        <circle r="64" fill="url(#photo-halo)"/>
        <image href={moonImage} x="-25.89" y="-26.06" width="50.77" height="50.77" mask="url(#lunar-edge)" onError={onMoonError}/>
      </g>}
    {skyline.map((d, i) => <path key={d} d={d} fill={palette[3+i]}/>)}
    <path d="M0 798Q210 756 385 791T704 782Q842 761 993 782T1440 775V900H0Z" fill="url(#valley-floor)"/>
    <path d="M676 777q52 10 48 27c-7 25-99 57-45 96h92c-72-50 1-66 2-94 0-17-37-26-83-30Z"
      fill={['#8b704e','#715b51','#394653'][phase]} opacity=".82"/>
    <path d="M823 803c-26 5-53 20-28 26 29 7 111 4 147-5 31-8 13-20-15-23-29-4-77-3-104 2Z"
      fill="url(#pond-sky)" opacity=".81"/>
    <path d="M819 818q26-3 56-3m-23 10q40 0 62-4m-66-11 31-2" fill="none" stroke={phase === 0 ? '#efd4af' : '#b8c9f2'} strokeWidth="1" opacity=".38"/>
    <g opacity={phase===0?.95:phase===1?.89:.83}>
      {fallbackBlooms.filter(flower=>!missingFlowers.includes(flower.id)).map(({id,key,...image})=>
        <image key={key} {...image} onError={()=>onFlowerError(id)}/>)}
    </g>
  </svg>
}

function StaticSkyMessage({visible}: {visible:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    let active=true
    void skyPattern().then(points=>{
      const context=canvas.current?.getContext('2d')
      if(!active||!context) return
      context.clearRect(0,0,1200,390)
      context.fillStyle='#fff6dd'
      for(let i=0;i<points.length;i+=3) {
        if(!points[i+2]) continue
        context.beginPath()
        context.arc(600+points[i]*1140,195-points[i+1]*1140,1.24,0,Math.PI*2)
        context.fill()
      }
    }).catch(()=>{})
    return()=>{active=false}
  },[])
  return <canvas ref={canvas} aria-hidden="true" width="1200" height="390"
    className={`pointer-events-none absolute top-[36%] left-[48%] w-[min(90vw,740px)] -translate-1/2 lg:left-[44%] lg:w-[min(79vw,650px)] motion-safe:transition-opacity motion-safe:duration-[3200ms] ${visible?'opacity-100':'opacity-0'}`}/>
}

export default function App() {
  const surface = useRef<HTMLDivElement>(null)
  const landscape = useRef<ReturnType<typeof createLandscape>>(null)
  const position = useRef(initialProgress)
  const running = useRef(false)
  const [progress, setProgress] = useState(initialProgress)
  const [playing, setPlaying] = useState(false)
  const [cameraPreset,setCameraPreset]=useState<CameraPreset|null>('Meadow')
  const [status, setStatus] = useState<'initial' | 'ready' | 'unavailable'>('initial')
  const [moonFailed, setMoonFailed] = useState(false)
  const [missingFlowers,setMissingFlowers]=useState<string[]>([])
  const [revealed,setRevealed]=useState(false)
  const nightStart=useRef<number|null>(null)
  const hasRevealed=useRef(false)
  const markFlowerError=(id:string)=>setMissingFlowers(previous=>previous.includes(id)?previous:[...previous,id])
  const phaseIndex = progress < .29 ? 0 : progress < .72 ? 1 : 2
  const phase = phases[phaseIndex]
  const resetReveal=()=>{
    nightStart.current=null;hasRevealed.current=false;setRevealed(false)
  }
  const seek = (value: number) => {
    if(value<1 && position.current===1)resetReveal()
    position.current=value;setProgress(value)
  }
  const toggle = () => {
    if (!running.current && position.current >= 1) seek(0)
    running.current = !running.current
    setPlaying(running.current)
  }
  const celebrate=()=>{
    resetReveal()
    running.current=false
    setPlaying(false)
    seek(1)
  }

  useEffect(() => {
    const host = surface.current
    if (!host) return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    let engine: ReturnType<typeof createLandscape> = null
    try {
      engine = createLandscape(host, (ready) => setStatus(ready ? 'ready' : 'unavailable'), () => setMoonFailed(true), markFlowerError)
      engine?.draw(0, position.current, query.matches)
    } catch {
      engine?.dispose()
      host.replaceChildren()
      engine = null
    }
    landscape.current = engine
    setStatus(engine ? 'ready' : 'unavailable')
    let frame = 0, last = 0, elapsed = 0, lastUi = 0, active = true
    const draw = (stamp: number) => {
      if(!active) return
      const delta = last ? Math.min(.066, (stamp - last) / 1000) : 0
      last = stamp
      elapsed += delta
      if (running.current) {
        position.current = Math.min(1, position.current + delta / 42)
        if (position.current === 1) {
          running.current = false
          setPlaying(false)
          setProgress(1)
        } else if (stamp - lastUi > 32) {
          setProgress(position.current)
          lastUi = stamp
        }
      }
      let reveal=-1
      if(position.current===1){
        nightStart.current??=stamp
        reveal=(stamp-nightStart.current)/1000-nightPause
        if(reveal>=0&&!hasRevealed.current){
          hasRevealed.current=true
          setRevealed(true)
          if(engine?.hero())setCameraPreset(null)
        }
      }
      engine?.draw(elapsed, position.current, query.matches,reveal)
      if(active) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      active = false
      cancelAnimationFrame(frame)
      engine?.dispose()
      landscape.current = null
    }
  }, [])

  return (
    <main className="relative isolate h-dvh overflow-hidden bg-[#0b0e1a] text-[#f5f0f0]" aria-label="360-degree mountain valley">
      <LandscapeFallback phase={phaseIndex} progress={progress} moonFailed={moonFailed} onMoonError={() => setMoonFailed(true)} missingFlowers={missingFlowers} onFlowerError={markFlowerError}/>
      {status!=='ready' && <StaticSkyMessage visible={revealed}/>}
      <div ref={surface} tabIndex={status === 'ready' ? 0 : -1} role="region"
        aria-label="Landscape camera. Drag to orbit, scroll or pinch to zoom, double-tap to inspect. Keyboard: arrow keys to orbit, plus and minus to zoom, square brackets to walk the trail."
        className={`absolute inset-0 touch-none focus-visible:!outline-offset-[-5px] ${status === 'ready' ? 'cursor-grab active:cursor-grabbing' : 'invisible'}`}
        onKeyDown={event => {
          if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','[',']'].includes(event.key)) {
            event.preventDefault()
            landscape.current?.nudge(event.key)
          }
        }}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,#070a161f,transparent_25%,transparent_68%,#06091496)]"/>

      <header className="pointer-events-none absolute inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-10 flex justify-center sm:top-7">
        <div className={`${glass} flex min-h-11 items-center gap-3 rounded-full px-4 text-sm backdrop-blur-[18px]`}>
          <span><Icon name={phase.icon}/></span>
          <time className="font-semibold tracking-[.08em] tabular-nums" dateTime={clock(progress)}>{clock(progress)}</time>
          <span aria-hidden="true" className="h-4 w-px bg-white/23"/>
          <span>{phase.name}</span>
        </div>
      </header>

      {(status === 'unavailable' || moonFailed || missingFlowers.length>0) && <p role="status" className={`${glass} absolute top-20 left-1/2 z-10 w-max max-w-[90%] -translate-x-1/2 rounded-2xl px-4 py-2 text-center text-sm backdrop-blur-[18px]`}>
        {[status==='unavailable'?'3D is unavailable. Showing a static landscape.':'',moonFailed?'The moon photograph could not be loaded.':'',missingFlowers.length?'Some flower images could not be loaded.':''].filter(Boolean).join(' ')}
      </p>}

      <div className="pointer-events-none absolute inset-x-0 bottom-[max(.5rem,env(safe-area-inset-bottom))] z-10 flex flex-col items-center justify-center gap-1 px-2 md:flex-row md:items-end md:gap-2">
        <div role="group" aria-label="Camera presets and zoom" className={`${dockGlass} pointer-events-auto flex max-w-full shrink-0 flex-wrap items-center justify-center gap-0.5 rounded-[24px] p-0.5 sm:gap-1`}>
          {cameraPresets.map(preset=><button key={preset} type="button"
            aria-pressed={cameraPreset===preset} disabled={status!=='ready'}
            onClick={()=>{landscape.current?.setPreset(preset);setCameraPreset(preset)}}
            className={`${glass} min-h-11 whitespace-nowrap rounded-full px-2 text-sm motion-safe:transition-colors sm:px-3
              disabled:cursor-not-allowed disabled:opacity-65 ${cameraPreset===preset
                ?'!border-white/55 !bg-white/20 font-semibold'
                :'hover:bg-white/20'}`}>
            {preset}
          </button>)}
          <button type="button" aria-label="Zoom out" disabled={status!=='ready'} className={control} onClick={()=>landscape.current?.zoomOut()}><Icon name="minus"/></button>
          <button type="button" aria-label="Zoom in" disabled={status!=='ready'} className={control} onClick={()=>landscape.current?.zoomIn()}><Icon name="plus"/></button>
        </div>
        <div className={`${dockGlass} pointer-events-auto w-full max-w-[432px] rounded-[24px] p-0.5 sm:px-1.5`}>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={toggle} aria-label={playing ? 'Pause day-to-night cycle' : 'Play day-to-night cycle'} className={control}>
              <Icon name={playing ? 'pause' : 'play'}/>
            </button>
            <input type="range" min="0" max="1" step=".001" value={progress}
              aria-label="Time of day" aria-valuetext={`${clock(progress)}, ${phase.name}`}
              onChange={event => seek(Number(event.target.value))}
              style={{'--played':`${progress * 100}%`} as CSSProperties}
              className={`${glass} block h-11 min-w-0 flex-1 cursor-pointer appearance-none rounded-full px-2.5 [--track:linear-gradient(to_right,#fff_0%,#fff_var(--played),#ffffff48_var(--played),#ffffff48_100%)] [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[image:var(--track)] [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[image:var(--track)] [&::-webkit-slider-thumb]:mt-[-5px] [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_10px_#ffffffa8]`}
            />
            <button type="button" onClick={celebrate} className={`${glass} flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-white/20`}>
              <Icon name="sparkle"/>Celebrate
            </button>
          </div>
            <div className="flex items-center justify-between gap-1 px-2">
              {phases.map(item => <button type="button" key={item.name} onClick={() => seek(item.value)}
                aria-pressed={phase === item}
                className={`min-h-11 whitespace-nowrap rounded-md px-1 text-sm text-white hover:bg-white/12 ${phase === item ? 'font-semibold underline decoration-white/60 underline-offset-4' : ''}`}>
                {item.name}
              </button>)}
            </div>
        </div>
      </div>
    </main>
  )
}
