import React, { useRef } from 'react';
import styled from 'styled-components';
import { Box, Title } from './PanelItem';

// Zone colours shared by the power and heart rate dials
export const ZONE_COLORS = {
    z1: '#b0b0b0',   // zone 1 (recovery)
    z2: '#2e9e3e',   // zone 2: green
    z3: '#f2c200',   // zone 3: yellow
    z4: '#f07d00',   // zone 4: orange
    z5: '#d7261e',   // zone 5: red
}

/**
 * Builds the dial settings for one dashboard item.
 *  - Power: zones in % of FTP, red (zone 5) from 100 % FTP, scale to 150 % FTP
 *  - Heartrate: zones in % of max HR (Z2 60-70, Z3 70-80, Z4 80-90, Z5 90-100), scale 50-100 % max HR
 *  - Cadence: 90 rpm at 12 o'clock (scale 40-140), green 80-100, red below 60 / above 120
 *  - Speed: plain dial, no zones
 */
export const getGaugeConfig = (title, { ftp, maxHr, speedUnit } = {}) => {
    if (title === 'Power') {
        const f = ftp > 0 ? ftp : 200
        const max = Math.ceil((f * 1.5) / 50) * 50
        return {
            min: 0, max,
            zones: [
                { from: 0, to: 0.55 * f, color: ZONE_COLORS.z1 },
                { from: 0.55 * f, to: 0.75 * f, color: ZONE_COLORS.z2 },
                { from: 0.75 * f, to: 0.90 * f, color: ZONE_COLORS.z3 },
                { from: 0.90 * f, to: 1.00 * f, color: ZONE_COLORS.z4 },
                { from: 1.00 * f, to: max, color: ZONE_COLORS.z5 },
            ]
        }
    }
    if (title === 'Heartrate') {
        const m = maxHr > 0 ? maxHr : 200
        return {
            min: Math.round(0.5 * m), max: m,
            zones: [
                { from: 0.5 * m, to: 0.6 * m, color: ZONE_COLORS.z1 },
                { from: 0.6 * m, to: 0.7 * m, color: ZONE_COLORS.z2 },
                { from: 0.7 * m, to: 0.8 * m, color: ZONE_COLORS.z3 },
                { from: 0.8 * m, to: 0.9 * m, color: ZONE_COLORS.z4 },
                { from: 0.9 * m, to: m, color: ZONE_COLORS.z5 },
            ]
        }
    }
    if (title === 'Cadence') {
        // optimal cadence 90 rpm sits at 12 o'clock: symmetric scale 40-140 rpm,
        // green around 90, then yellow, orange and red further away on both sides
        return {
            min: 40, max: 140,
            zones: [
                { from: 40, to: 60, color: ZONE_COLORS.z5 },
                { from: 60, to: 70, color: ZONE_COLORS.z4 },
                { from: 70, to: 80, color: ZONE_COLORS.z3 },
                { from: 80, to: 100, color: ZONE_COLORS.z2 },
                { from: 100, to: 110, color: ZONE_COLORS.z3 },
                { from: 110, to: 120, color: ZONE_COLORS.z4 },
                { from: 120, to: 140, color: ZONE_COLORS.z5 },
            ]
        }
    }
    if (title === 'Speed') {
        const max = speedUnit === 'mph' ? 40 : 60
        return { min: 0, max, zones: [{ from: 0, to: max, color: '#7fb8b8' }] }
    }
    return undefined
}

const DialArea = styled.div`
    position: relative;
    width: 100%;
    height: ${props => props.$hasSecondary ? '45%' : '76%'};
    display: flex;
    justify-content: center;
    align-items: flex-end;
`

const Secondary = styled.div`
    position: relative;
    height: 13%;
    border-top: rgb(229, 229, 229) 1px solid;
    display: flex;
    justify-content: center;
    align-items: center;
    font-family: "Roboto", "Arial", sans-serif;
    font-size: 1.1vw;
`

// small line diagram under the avg/max value: the dial's value over the last minutes,
// each segment coloured by its zone
const HISTORY_SECONDS = 120

const ChartArea = styled.div`
    width: 92%;
    height: 16%;
    margin: 0 4% 1% 4%;
`

export const zoneColor = (v, zones = []) => {
    const z = zones.find(z => v >= z.from && v < z.to) ?? (v >= (zones[zones.length - 1]?.to ?? 0) ? zones[zones.length - 1] : zones[0])
    return z?.color ?? '#999'
}

export const LineChart = ({ values = [], min, max, zones, length = HISTORY_SECONDS }) => {
    const Wd = 200, H = 40
    const y = v => H - 2 - (Math.max(min, Math.min(max, v)) - min) / (max - min) * (H - 4)
    const x = i => Wd - (values.length - 1 - i) * (Wd / (length - 1))
    const segs = []
    for (let i = 1; i < values.length; i++) {
        const a = values[i - 1], b = values[i]
        if (a === undefined || b === undefined) continue
        segs.push(<line key={i} x1={x(i - 1)} y1={y(a)} x2={x(i)} y2={y(b)} stroke={zoneColor(b, zones)} strokeWidth="2.5" strokeLinecap="round" />)
    }
    return (
        <ChartArea className="line-chart">
            <svg viewBox={`0 0 ${Wd} ${H}`} width="100%" height="100%" preserveAspectRatio="none">
                <rect x="0" y="0" width={Wd} height={H} fill="#f3f3f3" rx="3" />
                {segs}
            </svg>
        </ChartArea>
    )
}

/** keeps one sample per second of the dial's current value */
const useHistory = (value) => {
    const ref = useRef({ values: [], last: 0 })
    const now = Date.now()
    if (now - ref.current.last >= 900) {
        const num = Number.parseFloat(value)
        ref.current.values = [...ref.current.values, Number.isNaN(num) ? undefined : num].slice(-HISTORY_SECONDS)
        ref.current.last = now
    }
    return ref.current.values
}

const SecondaryLabel = styled.div`
    position: absolute;
    top: 0;
    left: 2px;
    font-size: 1vh;
`

const CX = 100, CY = 96, R = 84, W = 18

const angleOf = (v, min, max) => {
    const f = Math.max(0, Math.min(1, (v - min) / (max - min)))
    return Math.PI * (1 - f)            // 180 deg (left) ... 0 deg (right)
}
const point = (a, r = R) => [CX + r * Math.cos(a), CY - r * Math.sin(a)]

const arcPath = (from, to, min, max) => {
    const a1 = angleOf(from, min, max), a2 = angleOf(to, min, max)
    if (a1 - a2 <= 0.0001) return null
    const [x1, y1] = point(a1), [x2, y2] = point(a2)
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
}

export const Dial = ({ value, min, max, zones = [], unit }) => {
    const num = value === undefined || value === null || value === '' ? undefined : Number.parseFloat(value)
    const valid = num !== undefined && !Number.isNaN(num)
    const deg = 90 - (angleOf(valid ? num : min, min, max) * 180 / Math.PI)   // rotation from straight up

    return (
        <svg viewBox="0 0 200 108" width="100%" height="100%" preserveAspectRatio="xMidYMax meet">
            {zones.map((z, i) => {
                const d = arcPath(Math.max(z.from, min), Math.min(z.to, max), min, max)
                return d ? <path key={i} d={d} stroke={z.color} strokeWidth={W} fill="none" /> : null
            })}
            <text x={CX - R} y={CY + 11} fontSize="10" textAnchor="middle" fill="#555">{Math.round(min)}</text>
            <text x={CX + R} y={CY + 11} fontSize="10" textAnchor="middle" fill="#555">{Math.round(max)}</text>
            <g style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: 'transform 0.8s ease-out' }}>
                {/* short pointer across the coloured ring, leaving the centre free for the number */}
                <polygon points={`${CX - 4.5},${CY - R + W / 2 + 14} ${CX + 4.5},${CY - R + W / 2 + 14} ${CX},${CY - R - W / 2 - 4}`} fill="#111" stroke="white" strokeWidth="1" />
            </g>
            <text x={CX} y={CY - 8} fontSize="40" fontFamily="Roboto, Arial, sans-serif" textAnchor="middle" fill="#000">{valid ? value : '–'}</text>
            {unit ? <text x={CX + 52} y={CY - 8} fontSize="10" textAnchor="start" fill="#555">{unit}</text> : null}
        </svg>
    )
}

export const GaugeItem = ({ width, showHeader = true, title, data, gauge }) => {
    const d = Array.isArray(data) ? data : [data]
    const primary = d[0] ?? {}
    const secondary = d[1]
    const hasSecondary = secondary !== undefined
    const history = useHistory(primary.value)

    return (
        <Box width={width} className="gauge-item">
            {showHeader ? <Title>{title}</Title> : null}
            <DialArea $hasSecondary={hasSecondary}>
                <Dial value={primary.value} unit={primary.unit} {...gauge} />
            </DialArea>
            {hasSecondary ? (
                <Secondary>
                    {secondary.label ? <SecondaryLabel>{secondary.label}</SecondaryLabel> : null}
                    <div>{secondary.value ?? ' '}</div>
                </Secondary>
            ) : null}
            <LineChart values={history} min={gauge?.min} max={gauge?.max} zones={gauge?.zones} />
        </Box>
    )
}
