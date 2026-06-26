export const travelTools = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: 'Get the weather forecast for a city and date range.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name, for example Xiamen.' },
          date_range: { type: 'string', description: 'Travel date range, for example next weekend.' }
        },
        required: ['city', 'date_range']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_flights',
      description: 'Search flight options between two cities for a date range.',
      parameters: {
        type: 'object',
        properties: {
          from_city: { type: 'string', description: 'Departure city.' },
          to_city: { type: 'string', description: 'Destination city.' },
          date_range: { type: 'string', description: 'Travel date range.' }
        },
        required: ['from_city', 'to_city', 'date_range']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'search_hotels',
      description: 'Search hotel recommendations in a city.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'City name.' },
          budget: { type: 'string', description: 'Hotel budget preference, for example economy, mid-range, luxury.' }
        },
        required: ['city', 'budget']
      }
    }
  }
];

export const travelToolHandlers = {
  get_weather: ({ city, date_range }) => ({
    city,
    date_range,
    forecast: [
      { day: 'Day 1', weather: 'cloudy', temperature: '20-26C', suggestion: 'Good for city walks and seaside views.' },
      { day: 'Day 2', weather: 'light rain', temperature: '19-24C', suggestion: 'Bring an umbrella and plan indoor stops.' },
      { day: 'Day 3', weather: 'sunny', temperature: '21-27C', suggestion: 'Good for Gulangyu and beach time.' }
    ]
  }),
  search_flights: ({ from_city, to_city, date_range }) => ({
    from_city,
    to_city,
    date_range,
    options: [
      { flight: 'MF8123', departure: '08:20', arrival: '10:15', price: 'CNY 680' },
      { flight: 'CA1837', departure: '13:40', arrival: '15:35', price: 'CNY 760' },
      { flight: 'MU5245', departure: '19:10', arrival: '21:05', price: 'CNY 620' }
    ]
  }),
  search_hotels: ({ city, budget }) => ({
    city,
    budget,
    options: [
      { name: 'Zhongshan Road Boutique Hotel', area: 'Zhongshan Road', price: 'CNY 350/night', reason: 'Convenient food and ferry access.' },
      { name: 'Huandao Road Seaview Inn', area: 'Huandao Road', price: 'CNY 480/night', reason: 'Close to beaches and cycling routes.' },
      { name: 'SM City Business Hotel', area: 'SM City', price: 'CNY 300/night', reason: 'Good transport and shopping access.' }
    ]
  })
};
