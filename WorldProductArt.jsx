import React from 'react';
import {worldProductImage,worldProductSlot,worldProductModel,worldProductColumns} from './continuum-world-product-catalog.mjs';
export default function WorldProductArt({item}){
 const language=item.language||'ja',slot=worldProductSlot(item);if(slot<0)return null;
 return <div className="cw-product-art cw-product-photo" role="img" aria-label={item.native||item.ja||item.title} data-product-model={worldProductModel(item,language)} style={{backgroundImage:`url("${worldProductImage(item,language)}")`,backgroundPosition:`${slot%worldProductColumns*100/(worldProductColumns-1)}% ${Math.floor(slot/worldProductColumns)*100/(worldProductColumns-1)}%`}}/>;
}
