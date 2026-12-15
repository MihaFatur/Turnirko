/* Nova stran se odpre na vrhu.

   Ob kliku na povezavo brskalnik drsenja ne ponastavi: zanj je to ista stran, ki
   ji je vmesnik zamenjal vsebino. Dokler se je stran ob odprtju še nalagala, je
   bila za hip kratka in je gledalec pristal na vrhu po naključju; stran iz
   predpomnilnika se izriše takoj v celi višini in gledalec je pristal sredi nje. */
import { useLayoutEffect, useRef } from 'react'
import { NavigationType, useLocation, useNavigationType } from 'react-router-dom'

export function useDrsenjeNaVrh() {
  /* Samo pot: okno ekipe (?ekipa=), izbrani igralci (?prvi=) in sidra so ista
     stran in gledalca ne smejo premakniti. Sidro na novi strani (/o-ratingu#k7)
     poišče stran sama, v svojem učinku, torej po tem skoku. */
  const { pathname } = useLocation()
  const nacin = useNavigationType()
  const zadnja = useRef(pathname)

  useLayoutEffect(() => {
    if (zadnja.current === pathname) return
    zadnja.current = pathname
    /* »Nazaj« in »naprej«: mesto, na katerem je gledalec stran zapustil, vrne
       brskalnik sam. */
    if (nacin === NavigationType.Pop) return
    /* Takoj in ne gladko: razlaga ratinga ima v CSS gladko drsenje. */
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname, nacin])
}
