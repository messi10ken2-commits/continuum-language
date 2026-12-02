import React from 'react';
import {worldProductImage,worldProductSlot,worldProductModel} from './continuum-world-product-catalog.mjs';
export default function WorldProductArt({item}){
 const language=item.language||'ja',slot=worldProductSlot(item);if(slot<0)return null;
 return <div className="cw-product-art cw-product-photo" role="img" aria-label={item.native||item.ja||item.title} data-product-model={worldProductModel(item,language)} style={{backgroundImage:`url("${worldProductImage(item,language)}")`,backgroundPosition:`${slot%3*50}% ${Math.floor(slot/3)*50}%`}}/>;
}
