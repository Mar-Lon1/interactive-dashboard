import { Dataset } from '../types/data';
import { buildDatasetFromRaw } from '../utils/dataEngine';

const SAMPLE_PERFORMANCE_ROWS = [
  { Month: 'Jan 2026', Region: 'North America', Segment: 'Enterprise', Revenue: 148200, Expenses: 82400, Profit: 65800, Customers: 42, Conversion_Rate: 4.8 },
  { Month: 'Jan 2026', Region: 'Europe', Segment: 'Enterprise', Revenue: 112500, Expenses: 68100, Profit: 44400, Customers: 34, Conversion_Rate: 4.2 },
  { Month: 'Jan 2026', Region: 'Asia Pacific', Segment: 'Mid-Market', Revenue: 84600, Expenses: 51200, Profit: 33400, Customers: 51, Conversion_Rate: 5.1 },
  { Month: 'Feb 2026', Region: 'North America', Segment: 'Enterprise', Revenue: 162400, Expenses: 86900, Profit: 75500, Customers: 46, Conversion_Rate: 5.0 },
  { Month: 'Feb 2026', Region: 'Europe', Segment: 'Mid-Market', Revenue: 98400, Expenses: 60200, Profit: 38200, Customers: 44, Conversion_Rate: 4.6 },
  { Month: 'Feb 2026', Region: 'Asia Pacific', Segment: 'SMB', Revenue: 76300, Expenses: 45800, Profit: 30500, Customers: 68, Conversion_Rate: 5.9 },
  { Month: 'Mar 2026', Region: 'North America', Segment: 'Mid-Market', Revenue: 139800, Expenses: 74500, Profit: 65300, Customers: 58, Conversion_Rate: 5.4 },
  { Month: 'Mar 2026', Region: 'Europe', Segment: 'Enterprise', Revenue: 129600, Expenses: 73400, Profit: 56200, Customers: 39, Conversion_Rate: 4.5 },
  { Month: 'Mar 2026', Region: 'Asia Pacific', Segment: 'Enterprise', Revenue: 118900, Expenses: 66200, Profit: 52700, Customers: 31, Conversion_Rate: 4.9 },
  { Month: 'Apr 2026', Region: 'North America', Segment: 'Enterprise', Revenue: 178500, Expenses: 91200, Profit: 87300, Customers: 52, Conversion_Rate: 5.3 },
  { Month: 'Apr 2026', Region: 'Europe', Segment: 'SMB', Revenue: 84200, Expenses: 49600, Profit: 34600, Customers: 72, Conversion_Rate: 6.1 },
  { Month: 'Apr 2026', Region: 'Asia Pacific', Segment: 'Mid-Market', Revenue: 104700, Expenses: 59800, Profit: 44900, Customers: 61, Conversion_Rate: 5.5 },
  { Month: 'May 2026', Region: 'North America', Segment: 'SMB', Revenue: 116400, Expenses: 61800, Profit: 54600, Customers: 94, Conversion_Rate: 6.4 },
  { Month: 'May 2026', Region: 'Europe', Segment: 'Enterprise', Revenue: 144200, Expenses: 79500, Profit: 64700, Customers: 41, Conversion_Rate: 4.7 },
  { Month: 'May 2026', Region: 'Asia Pacific', Segment: 'Enterprise', Revenue: 131500, Expenses: 71400, Profit: 60100, Customers: 36, Conversion_Rate: 5.2 },
  { Month: 'Jun 2026', Region: 'North America', Segment: 'Enterprise', Revenue: 196800, Expenses: 98400, Profit: 98400, Customers: 57, Conversion_Rate: 5.6 },
  { Month: 'Jun 2026', Region: 'Europe', Segment: 'Mid-Market', Revenue: 119300, Expenses: 67200, Profit: 52100, Customers: 53, Conversion_Rate: 5.0 },
  { Month: 'Jun 2026', Region: 'Asia Pacific', Segment: 'SMB', Revenue: 92400, Expenses: 52100, Profit: 40300, Customers: 82, Conversion_Rate: 6.3 },
];

export const INITIAL_SAMPLE_DATASETS: Dataset[] = [
  buildDatasetFromRaw(
    'Regional Performance (Sample)',
    'Replace with your own CSV, TSV, or JSON data via Import Data or by pasting your data in chat.',
    SAMPLE_PERFORMANCE_ROWS,
    true,
    'sample-regional-performance'
  ),
];
