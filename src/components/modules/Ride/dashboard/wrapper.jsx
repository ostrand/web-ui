import React, { useCallback, useEffect, useRef, useState } from 'react'
import {RideDashboard} from './RideDashboard'
import { EventLogger } from 'gd-eventlog';
import { useActivityRide, useUserSettings } from 'incyclist-services';
import { getGaugeConfig } from '../../../molecules/Panel';
import { useUnmountEffect } from '../../../../hooks';


export const DynamicRideDashboard = ({zIndex,scheme='light',top,left,width,height})=> {

    const refLogger = useRef(new EventLogger('Dashboard'))
    const refObserver = useRef(null)
    const logger = refLogger.current
    const [items,setItems] = useState([])
    const service = useActivityRide()
    const userSettings = useUserSettings()


    const onActivityData = useCallback(() => { 
        const update = service.getDashboardDisplayProperties()
        setItems(update)        
    },[service])


    useEffect( ()=> {
        if (refObserver.current)
            return

        try {
            const observer = service.getObserver()

            if (observer ) {
                refObserver.current = observer

                // load intial data
                onActivityData()

                // register for updates
                observer.on('data',onActivityData )
            }
        }
        catch(err) {
            logger.logEvent({message:'error',error:err.message,fn:'getActiveItems',stack:err.stack})
        }


    },[logger, onActivityData, service])

    useUnmountEffect( ()=> {
        if (refObserver.current)
            refObserver.current.off('data', onActivityData)
    })

    
    const position = {top,left,width,height,zIndex}

    if ( !refObserver.current)  {
        return null;
    }


    if (!items?.length) {
        return null;
    }

    const rows = items[0].data.length 

    // Speed, Power, Heartrate and Cadence are shown as dials (FTP and max HR from the user profile)
    const getSetting = (key, def) => { try { return userSettings.get(key, def) ?? def } catch { return def } }
    const speedUnit = items.find(i => i?.title === 'Speed')?.data?.[0]?.unit
    const gaugeProps = { ftp: getSetting('user.ftp', 200), maxHr: getSetting('user.maxHr', 200), speedUnit }
    const gauges = {}
    ;['Speed', 'Power', 'Heartrate', 'Cadence'].forEach(t => { gauges[t] = getGaugeConfig(t, gaugeProps) })

    
    return (
        <RideDashboard 
            className='dashboard'
            items={items}
            rows={rows}
            showHeader={true}
            scheme = {scheme}
            gauges={gauges}
            {...position}
        />
    )

}