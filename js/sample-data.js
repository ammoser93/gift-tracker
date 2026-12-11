(function () {
  'use strict';

  function createSamplePeople() {
    var now = Date.now();
    return [
      {
        id: 'person_sample_mom',
        name: 'Mom',
        budget: 150,
        createdAt: now - 3000,
        gifts: [
          {
            id: 'gift_sample_1',
            name: 'Cashmere scarf',
            price: 68,
            bought: true,
            wrapped: true,
            store: 'Nordstrom',
            note: 'Deep forest green',
            createdAt: now - 2900,
          },
          {
            id: 'gift_sample_2',
            name: 'Artisan tea sampler',
            price: 32.5,
            bought: true,
            wrapped: false,
            store: 'Local tea shop',
            note: 'Herbal + Earl Grey',
            createdAt: now - 2800,
          },
          {
            id: 'gift_sample_3',
            name: 'Framed family photo',
            price: 50,
            bought: false,
            wrapped: false,
            store: '',
            note: '8x10 walnut frame',
            splitWith: ['person_sample_dad'],
            createdAt: now - 2700,
          },
        ],
      },
      {
        id: 'person_sample_dad',
        name: 'Dad',
        budget: 120,
        createdAt: now - 2000,
        gifts: [
          {
            id: 'gift_sample_4',
            name: 'Insulated travel mug',
            price: 38,
            bought: true,
            wrapped: false,
            store: 'REI',
            note: 'Slate blue, 16oz',
            createdAt: now - 1900,
          },
          {
            id: 'gift_sample_5',
            name: 'Merino wool socks (2-pack)',
            price: 44,
            bought: false,
            wrapped: false,
            store: 'Darn Tough',
            note: 'Size L',
            createdAt: now - 1800,
          },
        ],
      },
      {
        id: 'person_sample_alex',
        name: 'Alex',
        budget: null,
        createdAt: now - 1000,
        gifts: [
          {
            id: 'gift_sample_6',
            name: 'Board game — Wingspan',
            price: 54.99,
            bought: false,
            wrapped: false,
            store: '',
            note: '',
            createdAt: now - 900,
          },
        ],
      },
    ];
  }

  window.SampleData = {
    createSamplePeople: createSamplePeople,
  };
})();
