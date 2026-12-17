"""Run against a local Sprout server."""
import csv
import json
import sys
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError

SITES = """Nepal,Koshi,Biratnagar,26.45,87.27
Nepal,Madhesh,Janakpur,26.73,85.92
Nepal,Bagmati,Chitwan,27.6,84.35
Nepal,Gandaki,Pokhara,28.21,83.99
Nepal,Lumbini,Butwal,27.7,83.45
Nepal,Karnali,Jumla,29.28,82.18
Nepal,Sudurpashchim,Dhangadhi,28.7,80.59
Nepal,Bagmati,Kathmandu,27.71,85.32
Nepal,Gandaki,Jomsom,28.78,83.73
India,Andhra Pradesh,Guntur,16.31,80.44
India,Arunachal Pradesh,Itanagar,27.08,93.61
India,Assam,Jorhat,26.75,94.2
India,Bihar,Patna,25.59,85.14
India,Chhattisgarh,Raipur,21.25,81.63
India,Goa,Ponda,15.4,74.01
India,Gujarat,Anand,22.56,72.95
India,Haryana,Karnal,29.69,76.99
India,Himachal Pradesh,Shimla,31.1,77.17
India,Jharkhand,Ranchi,23.34,85.31
India,Karnataka,Mysuru,12.3,76.64
India,Kerala,Palakkad,10.78,76.65
India,Madhya Pradesh,Indore,22.72,75.86
India,Maharashtra,Nashik,20,73.79
India,Manipur,Imphal,24.82,93.94
India,Meghalaya,Shillong,25.58,91.89
India,Mizoram,Aizawl,23.73,92.72
India,Nagaland,Kohima,25.67,94.11
India,Odisha,Cuttack,20.46,85.88
India,Punjab,Ludhiana,30.9,75.85
India,Rajasthan,Jaisalmer,26.92,70.91
India,Sikkim,Gangtok,27.33,88.61
India,Tamil Nadu,Thanjavur,10.79,79.14
India,Telangana,Warangal,17.97,79.59
India,Tripura,Agartala,23.83,91.28
India,Uttar Pradesh,Lucknow,26.85,80.95
India,Uttarakhand,Dehradun,30.32,78.03
India,West Bengal,Bardhaman,23.23,87.86
India,Andaman and Nicobar Islands,Sri Vijaya Puram,11.62,92.73
India,Chandigarh,Chandigarh,30.74,76.78
India,Dadra and Nagar Haveli and Daman and Diu,Silvassa,20.27,73.01
India,Delhi,New Delhi,28.61,77.21
India,Jammu and Kashmir,Srinagar,34.08,74.8
India,Ladakh,Leh,34.16,77.58
India,Lakshadweep,Kavaratti,10.57,72.64
India,Puducherry,Puducherry,11.94,79.81
Bangladesh,Rajshahi,Rajshahi,24.37,88.6
Bhutan,Paro,Paro,27.43,89.42
Pakistan,Punjab,Faisalabad,31.42,73.08
Sri Lanka,Central,Kandy,7.29,80.64
Kenya,Nakuru,Nakuru,-0.3,36.07
Brazil,Sao Paulo,Ribeirao Preto,-21.17,-47.81"""

def check(line):
    country, region, place, lat, lon = line.split(',')
    payload = json.dumps(dict(lat=float(lat), lon=float(lon))).encode()
    request = Request('http://localhost:3000/api/recommend', payload, {'Content-Type':'application/json'})
    try:
        with urlopen(request, timeout=36) as response:
            data = json.load(response)
        crops = data.get('climateCrops', data['crops'])
        if not crops and data.get('warning'):
            return [country, region, place, lat, lon, 'outside range'] + [''] * 13
        review = {}
        if len(set(c['crop'] for c in crops)) != 5:
            raise ValueError('invalid ranking')
        return [country, region, place, lat, lon, 'OK',
                'default' if data['ph_is_default'] else 'SoilGrids', len(data['months']),
                data['temperature'], round(data['rainfall'],1), data['elevation'],
                *[c['crop'] for c in crops]]
    except HTTPError as e:
        status = str(e.code)
    except (OSError, ValueError, KeyError) as e:
        status = type(e).__name__
    return [country, region, place, lat, lon, status] + [''] * 13

if __name__ == '__main__':
    writer = csv.writer(sys.stdout, lineterminator='\n')
    writer.writerow('country region place latitude longitude status pH_source months mean_C monthly_mm elevation_m first second third fourth fifth'.split())
    for index, site in enumerate(SITES.splitlines()):
        if index:
            time.sleep(1)
        writer.writerow(check(site))
        sys.stdout.flush()
