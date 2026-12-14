export interface CityOption {
  name: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface StateOption {
  name: string;
  defaultLat: number;
  defaultLon: number;
  defaultTz: string;
  cities: CityOption[];
}

export interface CountryOption {
  name: string;
  defaultLat: number;
  defaultLon: number;
  defaultTz: string;
  states: StateOption[];
}

export const LOCATION_DATA: CountryOption[] = [
  {
    name: 'India',
    defaultLat: 20.5937,
    defaultLon: 78.9629,
    defaultTz: 'Asia/Kolkata',
    states: [
      {
        name: 'Maharashtra',
        defaultLat: 19.076,
        defaultLon: 72.8777,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Mumbai', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
          { name: 'Pune', lat: 18.5204, lon: 73.8567, tz: 'Asia/Kolkata' },
          { name: 'Nagpur', lat: 21.1458, lon: 79.0882, tz: 'Asia/Kolkata' },
          { name: 'Nashik', lat: 19.9975, lon: 73.7898, tz: 'Asia/Kolkata' },
          { name: 'Thane', lat: 19.2183, lon: 72.9781, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Delhi',
        defaultLat: 28.6139,
        defaultLon: 77.209,
        defaultTz: 'Asia/Kolkata',
        cities: [{ name: 'New Delhi', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' }],
      },
      {
        name: 'Karnataka',
        defaultLat: 12.9716,
        defaultLon: 77.5946,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Bengaluru', lat: 12.9716, lon: 77.5946, tz: 'Asia/Kolkata' },
          { name: 'Mysuru', lat: 12.2958, lon: 76.6394, tz: 'Asia/Kolkata' },
          { name: 'Mangaluru', lat: 12.9141, lon: 74.856, tz: 'Asia/Kolkata' },
          { name: 'Hubballi', lat: 15.3647, lon: 75.124, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Tamil Nadu',
        defaultLat: 13.0827,
        defaultLon: 80.2707,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Chennai', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' },
          { name: 'Coimbatore', lat: 11.0168, lon: 76.9558, tz: 'Asia/Kolkata' },
          { name: 'Madurai', lat: 9.9252, lon: 78.1198, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'West Bengal',
        defaultLat: 22.5726,
        defaultLon: 88.3639,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Kolkata', lat: 22.5726, lon: 88.3639, tz: 'Asia/Kolkata' },
          { name: 'Howrah', lat: 22.5958, lon: 88.2636, tz: 'Asia/Kolkata' },
          { name: 'Siliguri', lat: 26.7271, lon: 88.3953, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Gujarat',
        defaultLat: 23.0225,
        defaultLon: 72.5714,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Ahmedabad', lat: 23.0225, lon: 72.5714, tz: 'Asia/Kolkata' },
          { name: 'Surat', lat: 21.1702, lon: 72.8311, tz: 'Asia/Kolkata' },
          { name: 'Vadodara', lat: 22.3072, lon: 73.1812, tz: 'Asia/Kolkata' },
          { name: 'Rajkot', lat: 22.3039, lon: 70.8022, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Uttar Pradesh',
        defaultLat: 26.8467,
        defaultLon: 80.9462,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Lucknow', lat: 26.8467, lon: 80.9462, tz: 'Asia/Kolkata' },
          { name: 'Kanpur', lat: 26.4499, lon: 80.3319, tz: 'Asia/Kolkata' },
          { name: 'Varanasi', lat: 25.3176, lon: 82.9739, tz: 'Asia/Kolkata' },
          { name: 'Noida', lat: 28.5355, lon: 77.391, tz: 'Asia/Kolkata' },
          { name: 'Agra', lat: 27.1767, lon: 78.0081, tz: 'Asia/Kolkata' },
          { name: 'Prayagraj', lat: 25.4358, lon: 81.8463, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Rajasthan',
        defaultLat: 26.9124,
        defaultLon: 75.7873,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Jaipur', lat: 26.9124, lon: 75.7873, tz: 'Asia/Kolkata' },
          { name: 'Udaipur', lat: 24.5854, lon: 73.7125, tz: 'Asia/Kolkata' },
          { name: 'Jodhpur', lat: 26.2389, lon: 73.0243, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Telangana',
        defaultLat: 17.385,
        defaultLon: 78.4867,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Hyderabad', lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' },
          { name: 'Warangal', lat: 17.9689, lon: 79.5941, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Kerala',
        defaultLat: 9.9312,
        defaultLon: 76.2673,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Kochi', lat: 9.9312, lon: 76.2673, tz: 'Asia/Kolkata' },
          { name: 'Thiruvananthapuram', lat: 8.5241, lon: 76.9366, tz: 'Asia/Kolkata' },
          { name: 'Kozhikode', lat: 11.2588, lon: 75.7804, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Madhya Pradesh',
        defaultLat: 23.2599,
        defaultLon: 77.4126,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Indore', lat: 22.7196, lon: 75.8577, tz: 'Asia/Kolkata' },
          { name: 'Bhopal', lat: 23.2599, lon: 77.4126, tz: 'Asia/Kolkata' },
          { name: 'Ujjain', lat: 23.1765, lon: 75.7885, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Punjab',
        defaultLat: 30.7333,
        defaultLon: 76.7794,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Chandigarh', lat: 30.7333, lon: 76.7794, tz: 'Asia/Kolkata' },
          { name: 'Ludhiana', lat: 30.901, lon: 75.8573, tz: 'Asia/Kolkata' },
          { name: 'Amritsar', lat: 31.634, lon: 74.8723, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Haryana',
        defaultLat: 28.4595,
        defaultLon: 77.0266,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Gurugram', lat: 28.4595, lon: 77.0266, tz: 'Asia/Kolkata' },
          { name: 'Faridabad', lat: 28.4089, lon: 77.3178, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Bihar',
        defaultLat: 25.5941,
        defaultLon: 85.1376,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Patna', lat: 25.5941, lon: 85.1376, tz: 'Asia/Kolkata' },
          { name: 'Gaya', lat: 24.7914, lon: 85.0002, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Odisha',
        defaultLat: 20.2961,
        defaultLon: 85.8245,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Bhubaneswar', lat: 20.2961, lon: 85.8245, tz: 'Asia/Kolkata' },
          { name: 'Cuttack', lat: 20.4625, lon: 85.883, tz: 'Asia/Kolkata' },
        ],
      },
      {
        name: 'Assam',
        defaultLat: 26.1445,
        defaultLon: 91.7362,
        defaultTz: 'Asia/Kolkata',
        cities: [{ name: 'Guwahati', lat: 26.1445, lon: 91.7362, tz: 'Asia/Kolkata' }],
      },
      {
        name: 'Goa',
        defaultLat: 15.4909,
        defaultLon: 73.8278,
        defaultTz: 'Asia/Kolkata',
        cities: [
          { name: 'Panaji', lat: 15.4909, lon: 73.8278, tz: 'Asia/Kolkata' },
          { name: 'Margao', lat: 15.2832, lon: 73.9862, tz: 'Asia/Kolkata' },
        ],
      },
    ],
  },
  {
    name: 'United States',
    defaultLat: 40.7128,
    defaultLon: -74.006,
    defaultTz: 'America/New_York',
    states: [
      {
        name: 'New York',
        defaultLat: 40.7128,
        defaultLon: -74.006,
        defaultTz: 'America/New_York',
        cities: [{ name: 'New York City', lat: 40.7128, lon: -74.006, tz: 'America/New_York' }],
      },
      {
        name: 'California',
        defaultLat: 34.0522,
        defaultLon: -118.2437,
        defaultTz: 'America/Los_Angeles',
        cities: [
          { name: 'Los Angeles', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
          { name: 'San Francisco', lat: 37.7749, lon: -122.4194, tz: 'America/Los_Angeles' },
        ],
      },
      {
        name: 'Texas',
        defaultLat: 29.7604,
        defaultLon: -95.3698,
        defaultTz: 'America/Chicago',
        cities: [
          { name: 'Houston', lat: 29.7604, lon: -95.3698, tz: 'America/Chicago' },
          { name: 'Austin', lat: 30.2672, lon: -97.7431, tz: 'America/Chicago' },
        ],
      },
    ],
  },
  {
    name: 'United Kingdom',
    defaultLat: 51.5072,
    defaultLon: -0.1276,
    defaultTz: 'Europe/London',
    states: [
      {
        name: 'England',
        defaultLat: 51.5072,
        defaultLon: -0.1276,
        defaultTz: 'Europe/London',
        cities: [
          { name: 'London', lat: 51.5072, lon: -0.1276, tz: 'Europe/London' },
          { name: 'Manchester', lat: 53.4808, lon: -2.2426, tz: 'Europe/London' },
        ],
      },
    ],
  },
  {
    name: 'Canada',
    defaultLat: 43.6532,
    defaultLon: -79.3832,
    defaultTz: 'America/Toronto',
    states: [
      {
        name: 'Ontario',
        defaultLat: 43.6532,
        defaultLon: -79.3832,
        defaultTz: 'America/Toronto',
        cities: [{ name: 'Toronto', lat: 43.6532, lon: -79.3832, tz: 'America/Toronto' }],
      },
      {
        name: 'British Columbia',
        defaultLat: 49.2827,
        defaultLon: -123.1207,
        defaultTz: 'America/Vancouver',
        cities: [{ name: 'Vancouver', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver' }],
      },
    ],
  },
  {
    name: 'Australia',
    defaultLat: -33.8688,
    defaultLon: 151.2093,
    defaultTz: 'Australia/Sydney',
    states: [
      {
        name: 'New South Wales',
        defaultLat: -33.8688,
        defaultLon: 151.2093,
        defaultTz: 'Australia/Sydney',
        cities: [{ name: 'Sydney', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' }],
      },
      {
        name: 'Victoria',
        defaultLat: -37.8136,
        defaultLon: 144.9631,
        defaultTz: 'Australia/Melbourne',
        cities: [{ name: 'Melbourne', lat: -37.8136, lon: 144.9631, tz: 'Australia/Melbourne' }],
      },
    ],
  },
  {
    name: 'UAE',
    defaultLat: 25.2048,
    defaultLon: 55.2708,
    defaultTz: 'Asia/Dubai',
    states: [
      {
        name: 'Dubai',
        defaultLat: 25.2048,
        defaultLon: 55.2708,
        defaultTz: 'Asia/Dubai',
        cities: [{ name: 'Dubai', lat: 25.2048, lon: 55.2708, tz: 'Asia/Dubai' }],
      },
    ],
  },
  {
    name: 'Singapore',
    defaultLat: 1.3521,
    defaultLon: 103.8198,
    defaultTz: 'Asia/Singapore',
    states: [
      {
        name: 'Central Singapore',
        defaultLat: 1.3521,
        defaultLon: 103.8198,
        defaultTz: 'Asia/Singapore',
        cities: [{ name: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 'Asia/Singapore' }],
      },
    ],
  },
  {
    name: 'Nepal',
    defaultLat: 27.7172,
    defaultLon: 85.324,
    defaultTz: 'Asia/Kathmandu',
    states: [
      {
        name: 'Bagmati',
        defaultLat: 27.7172,
        defaultLon: 85.324,
        defaultTz: 'Asia/Kathmandu',
        cities: [{ name: 'Kathmandu', lat: 27.7172, lon: 85.324, tz: 'Asia/Kathmandu' }],
      },
    ],
  },
];

export const OTHER_OPTION = '__OTHER__';

export function parseBirthPlaceParts(birthPlace: string): {
  country: string;
  state: string;
  city: string;
} {
  const parts = birthPlace
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return {
      city: parts[0] ?? '',
      state: parts[1] ?? '',
      country: parts.slice(2).join(', '),
    };
  }
  if (parts.length === 2) {
    return {
      city: parts[0] ?? '',
      state: '',
      country: parts[1] ?? 'India',
    };
  }
  return {
    city: parts[0] ?? 'Mumbai',
    state: 'Maharashtra',
    country: 'India',
  };
}
