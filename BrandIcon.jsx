import React from 'react';
import icon from './assets/capybara-icon.png';
import './brand.css';
export default function BrandIcon({className=''}){return <img className={'continuum-brand-icon '+className} src={icon} alt="" aria-hidden="true" width="44" height="44" decoding="async"/>;}
export function BrandLoader(){return <span className="continuum-brand-loader" aria-hidden="true"><BrandIcon/><span className="continuum-loading-dots"><i/><i/><i/></span></span>;}
