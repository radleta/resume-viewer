// A fictional sample deliberately omits skill extensions and several dates.
const sampleData = {
  basics: {
    name: 'Maya Ellis',
    label: 'Exhibit Designer',
    summary: 'I turn local stories into hands-on exhibits for families and school groups.',
    location: { city: 'Portland', region: 'OR' },
  },
  work: [
    {
      name: 'North Quay Museum',
      position: 'Exhibit Designer',
      startDate: '2023-02',
      summary: 'Designs interactive galleries and visitor guides with local educators.',
      highlights: [
        'Tested the river exhibit with three visiting classes.',
        'Produced a tactile map and a large-print field guide.',
      ],
    },
    {
      name: 'Field & Pine',
      position: 'Studio Assistant',
      startDate: '2021',
      endDate: '2022',
      summary: 'Built small-scale models, cut paper prototypes and exhibition signs.',
    },
  ],
  projects: [
    {
      name: 'The river table',
      description:
        'A tabletop model visitors can use to see where water collects. An educator can remove the top to reveal the local watershed.',
      startDate: '2024-03',
      endDate: '2024-03',
      keywords: ['Model making', 'Exhibit design'],
    },
    {
      name: 'Field guide',
      description: 'A pocket foldout for the garden trail.',
      keywords: ['Typography'],
    },
  ],
  skills: [
    { name: 'Design', keywords: ['Typography', 'Exhibit design', 'Model making', 'Wayfinding'] },
  ],
  education: [{ institution: 'School of Applied Art', studyType: 'BFA', area: 'Spatial design' }],
};
export const sampleText = JSON.stringify(sampleData, null, 2);
