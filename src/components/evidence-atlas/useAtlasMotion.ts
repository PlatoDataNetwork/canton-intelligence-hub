import { useEffect, useState, type RefObject } from 'react';
import { formatNumber, interpolatedValue } from './animation';
export function useAtlasMotion(root: RefObject<HTMLElement | null>, dataVersion: unknown) {
 useEffect(() => {
  const element = root.current;
  if (!element) return;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const frames = new Set<number>();
  const counters = Array.from(element.querySelectorAll<HTMLElement>('[data-count]'));
  const reveals = Array.from(element.querySelectorAll<HTMLElement>('[data-reveal]'));
  const bars = Array.from(element.querySelectorAll<HTMLElement>('[data-progress]'));
  function settle(node: HTMLElement) {
   if (node.hasAttribute('data-count')) { const n = Number(node.dataset["count"]); node.textContent = node.dataset["decimal"] ? n.toFixed(1) : formatNumber(n); }
   else if (node.hasAttribute('data-progress')) node.style.setProperty('--fill', `${node.dataset["progress"]}%`);
   else node.classList.add('is-visible');
  }
  function animate(node: HTMLElement) {
   if (preference.matches) {settle(node); return;}
   if (node.hasAttribute('data-reveal')) {node.classList.add('is-visible'); return;}
   const duration = 1450; let start: number | undefined;
   const target = Number(node.dataset["count"] ?? node.dataset["progress"]);
   function tick(time: number) {
    start ??= time; const elapsed = Math.min(1,(time-start)/duration); const value = interpolatedValue(target,elapsed);
    if (node.hasAttribute('data-count')) node.textContent = node.dataset["decimal"] ? value.toFixed(1) : formatNumber(value);
    else node.style.setProperty('--fill', `${value}%`);
    if (elapsed < 1) {const id=requestAnimationFrame(tick); frames.add(id);} else settle(node);
   }
   const id = requestAnimationFrame(tick); frames.add(id);
  }
  counters.forEach(node => {node.textContent = node.dataset["decimal"] ? '0.0' : '0';});
  bars.forEach(node => node.style.setProperty('--fill','0%'));
  reveals.forEach(node => node.classList.remove('is-visible'));
  const observer = new IntersectionObserver(entries => {entries.forEach(entry => {if(entry.isIntersecting){animate(entry.target as HTMLElement);observer.unobserve(entry.target);}});}, {threshold:.08});
  [...reveals,...counters,...bars].forEach(node => {if(preference.matches) settle(node); else observer.observe(node);});
  const onPreference = () => { if(preference.matches) {frames.forEach(cancelAnimationFrame); observer.disconnect(); [...reveals,...counters,...bars].forEach(settle);} };
  preference.addEventListener('change',onPreference);
  return () => {observer.disconnect();frames.forEach(cancelAnimationFrame);preference.removeEventListener('change',onPreference);};
 }, [root,dataVersion]);
}
export function useReducedMotion() {
 const [reduced,setReduced] = useState(false);
 useEffect(()=>{const mq=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setReduced(mq.matches);update();mq.addEventListener('change',update);return()=>mq.removeEventListener('change',update);},[]);
 return reduced;
}
