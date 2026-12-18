import React from 'react'
import {createRoot} from 'react-dom/client'
import {HashRouter, Link} from 'react-router-dom'
import {LayoutDashboard,Dumbbell,Library,BicepsFlexed,CalendarDays,BookOpen,History,ChartSpline,Ruler,Users,Settings} from 'lucide-react'
import {ResponsiveContainer,LineChart,Line,XAxis,YAxis,Tooltip} from 'recharts'
import * as Dialog from '@radix-ui/react-dialog'
import i18next from 'i18next'
import pl from './locales/pl.json'
import en from './locales/en.json'
import './utilities.css'
import './style.css'
import {boot} from './app'
const root=createRoot(document.getElementById('root')!)
const icons=[LayoutDashboard,Dumbbell,Library,BicepsFlexed,CalendarDays,BookOpen,History,ChartSpline,Ruler,Users,Settings]
i18next.init({resources:{pl:{translation:pl},en:{translation:en}},fallbackLng:'en',initAsync:false})
boot({live:true,
 render:node=>root.render(<HashRouter>{node}</HashRouter>),
 translate:(lang,key)=>i18next.t(key,{lng:lang}),
 nav:(i,key,label,current)=>{const Icon=icons[i];return <Link reloadDocument key={key} to={'/'+key} className={current?'selected':''}><Icon size={19}/>{label}</Link>},
 modal:(title,body,close)=><Dialog.Root open onOpenChange={v=>!v&&close()}><Dialog.Portal><Dialog.Overlay className="shade"/><Dialog.Content className="modal" aria-describedby={undefined}><Dialog.Title>{title}</Dialog.Title>{body}</Dialog.Content></Dialog.Portal></Dialog.Root>,
 chart:(rows,label)=><ResponsiveContainer width="100%" height={215}><LineChart data={rows}><XAxis dataKey="date" minTickGap={30}/><YAxis width={55}/><Tooltip contentStyle={{background:'var(--card)'}}/><Line dataKey="value" name={label} stroke="var(--a)" strokeWidth={3}/></LineChart></ResponsiveContainer>
})


