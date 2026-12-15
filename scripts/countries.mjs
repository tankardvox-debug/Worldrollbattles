// The 195 countries the UN recognises as states (193 members + Vatican City + Palestine, the two observers).
// [iso3, iso2 (flag file name), display name]. Names are spell-checked by hand; keep gender-neutral lines elsewhere.
export const UN195 = [
['AFG','af','Afghanistan'],['ALB','al','Albania'],['DZA','dz','Algeria'],['AND','ad','Andorra'],['AGO','ao','Angola'],['ATG','ag','Antigua and Barbuda'],
['ARG','ar','Argentina'],['ARM','am','Armenia'],['AUS','au','Australia'],['AUT','at','Austria'],['AZE','az','Azerbaijan'],['BHS','bs','Bahamas'],
['BHR','bh','Bahrain'],['BGD','bd','Bangladesh'],['BRB','bb','Barbados'],['BLR','by','Belarus'],['BEL','be','Belgium'],['BLZ','bz','Belize'],
['BEN','bj','Benin'],['BTN','bt','Bhutan'],['BOL','bo','Bolivia'],['BIH','ba','Bosnia'],['BWA','bw','Botswana'],['BRA','br','Brazil'],
['BRN','bn','Brunei'],['BGR','bg','Bulgaria'],['BFA','bf','Burkina Faso'],['BDI','bi','Burundi'],['CPV','cv','Cape Verde'],['KHM','kh','Cambodia'],
['CMR','cm','Cameroon'],['CAN','ca','Canada'],['CAF','cf','Central African Republic'],['TCD','td','Chad'],['CHL','cl','Chile'],['CHN','cn','China'],
['COL','co','Colombia'],['COM','km','Comoros'],['COG','cg','Congo'],['COD','cd','DR Congo'],['CRI','cr','Costa Rica'],['CIV','ci','Ivory Coast'],
['HRV','hr','Croatia'],['CUB','cu','Cuba'],['CYP','cy','Cyprus'],['CZE','cz','Czechia'],['DNK','dk','Denmark'],['DJI','dj','Djibouti'],
['DMA','dm','Dominica'],['DOM','do','Dominican Republic'],['ECU','ec','Ecuador'],['EGY','eg','Egypt'],['SLV','sv','El Salvador'],['GNQ','gq','Equatorial Guinea'],
['ERI','er','Eritrea'],['EST','ee','Estonia'],['SWZ','sz','Eswatini'],['ETH','et','Ethiopia'],['FJI','fj','Fiji'],['FIN','fi','Finland'],
['FRA','fr','France'],['GAB','ga','Gabon'],['GMB','gm','Gambia'],['GEO','ge','Georgia'],['DEU','de','Germany'],['GHA','gh','Ghana'],
['GRC','gr','Greece'],['GRD','gd','Grenada'],['GTM','gt','Guatemala'],['GIN','gn','Guinea'],['GNB','gw','Guinea-Bissau'],['GUY','gy','Guyana'],
['HTI','ht','Haiti'],['HND','hn','Honduras'],['HUN','hu','Hungary'],['ISL','is','Iceland'],['IND','in','India'],['IDN','id','Indonesia'],
['IRN','ir','Iran'],['IRQ','iq','Iraq'],['IRL','ie','Ireland'],['ISR','il','Israel'],['ITA','it','Italy'],['JAM','jm','Jamaica'],
['JPN','jp','Japan'],['JOR','jo','Jordan'],['KAZ','kz','Kazakhstan'],['KEN','ke','Kenya'],['KIR','ki','Kiribati'],['PRK','kp','North Korea'],
['KOR','kr','South Korea'],['KWT','kw','Kuwait'],['KGZ','kg','Kyrgyzstan'],['LAO','la','Laos'],['LVA','lv','Latvia'],['LBN','lb','Lebanon'],
['LSO','ls','Lesotho'],['LBR','lr','Liberia'],['LBY','ly','Libya'],['LIE','li','Liechtenstein'],['LTU','lt','Lithuania'],['LUX','lu','Luxembourg'],
['MDG','mg','Madagascar'],['MWI','mw','Malawi'],['MYS','my','Malaysia'],['MDV','mv','Maldives'],['MLI','ml','Mali'],['MLT','mt','Malta'],
['MHL','mh','Marshall Islands'],['MRT','mr','Mauritania'],['MUS','mu','Mauritius'],['MEX','mx','Mexico'],['FSM','fm','Micronesia'],['MDA','md','Moldova'],
['MCO','mc','Monaco'],['MNG','mn','Mongolia'],['MNE','me','Montenegro'],['MAR','ma','Morocco'],['MOZ','mz','Mozambique'],['MMR','mm','Myanmar'],
['NAM','na','Namibia'],['NRU','nr','Nauru'],['NPL','np','Nepal'],['NLD','nl','Netherlands'],['NZL','nz','New Zealand'],['NIC','ni','Nicaragua'],
['NER','ne','Niger'],['NGA','ng','Nigeria'],['MKD','mk','North Macedonia'],['NOR','no','Norway'],['OMN','om','Oman'],['PAK','pk','Pakistan'],
['PLW','pw','Palau'],['PAN','pa','Panama'],['PNG','pg','Papua New Guinea'],['PRY','py','Paraguay'],['PER','pe','Peru'],['PHL','ph','Philippines'],
['POL','pl','Poland'],['PRT','pt','Portugal'],['QAT','qa','Qatar'],['ROU','ro','Romania'],['RUS','ru','Russia'],['RWA','rw','Rwanda'],
['KNA','kn','St Kitts and Nevis'],['LCA','lc','St Lucia'],['VCT','vc','St Vincent'],['WSM','ws','Samoa'],['SMR','sm','San Marino'],['STP','st','Sao Tome'],
['SAU','sa','Saudi Arabia'],['SEN','sn','Senegal'],['SRB','rs','Serbia'],['SYC','sc','Seychelles'],['SLE','sl','Sierra Leone'],['SGP','sg','Singapore'],
['SVK','sk','Slovakia'],['SVN','si','Slovenia'],['SLB','sb','Solomon Islands'],['SOM','so','Somalia'],['ZAF','za','South Africa'],['SSD','ss','South Sudan'],
['ESP','es','Spain'],['LKA','lk','Sri Lanka'],['SDN','sd','Sudan'],['SUR','sr','Suriname'],['SWE','se','Sweden'],['CHE','ch','Switzerland'],
['SYR','sy','Syria'],['TJK','tj','Tajikistan'],['TZA','tz','Tanzania'],['THA','th','Thailand'],['TLS','tl','East Timor'],['TGO','tg','Togo'],
['TON','to','Tonga'],['TTO','tt','Trinidad and Tobago'],['TUN','tn','Tunisia'],['TUR','tr','Turkey'],['TKM','tm','Turkmenistan'],['TUV','tv','Tuvalu'],
['UGA','ug','Uganda'],['UKR','ua','Ukraine'],['ARE','ae','UAE'],['GBR','gb','United Kingdom'],['USA','us','United States'],['URY','uy','Uruguay'],
['UZB','uz','Uzbekistan'],['VUT','vu','Vanuatu'],['VEN','ve','Venezuela'],['VNM','vn','Vietnam'],['YEM','ye','Yemen'],['ZMB','zm','Zambia'],
['ZWE','zw','Zimbabwe'],['VAT','va','Vatican'],['PSE','ps','Palestine'],
];
// Places the UN does not list: drawn as unclaimed ground, never take part. [iso3, iso2, name, Natural Earth ADM0_A3 candidates]
export const OTHER = [
  ['TWN','tw','Taiwan',['TWN']], ['XKX','xk','Kosovo',['KOS','XKX']], ['ESH','eh','Western Sahara',['SAH','ESH']], ['SOL','xx','Somaliland',['SOL']],
  ['CYN','xx','Northern Cyprus',['CYN']], ['PRI','pr','Puerto Rico',['PRI']], ['NCL','nc','New Caledonia',['NCL']], ['FLK','fk','Falkland Islands',['FLK']],
  ['ATF','tf','French Southern Lands',['ATF']], ['HKG','hk','Hong Kong',['HKG']],
];
// Natural Earth 'ADM0_A3' codes that differ from ISO3 for the 195.
export const NE_ALIAS = { SSD: ['SDS'], PSE: ['PSX'], SRB: ['SRB'], MKD: ['MKD'], VAT: ['VAT'], TLS: ['TLS'], SWZ: ['SWZ'] };
