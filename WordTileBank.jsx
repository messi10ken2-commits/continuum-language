import React,{useMemo,useState} from 'react';
import {wordTileOrder,tileDirection} from './word-tile-order.mjs';
export default function WordTileBank({tokens,answer,joiner,locale,selected=[],disabled=false,onChoose}){
 const [seed]=useState(()=>globalThis.crypto.randomUUID());
 const order=useMemo(()=>wordTileOrder(tokens,answer,joiner,seed),[tokens,answer,joiner,seed]);
 return <div className="word-builder-tiles" dir={tileDirection(locale)} lang={locale}>{order.map(index=><button key={index} type="button" data-token-index={index} disabled={disabled||selected.includes(index)} onClick={()=>onChoose(index)}>{tokens[index]}</button>)}</div>;
}
