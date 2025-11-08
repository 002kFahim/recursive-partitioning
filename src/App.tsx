import { useState } from 'react';
import { Partition, PartitionData } from './Partition';
import { generateRandomColor } from './utils';

function App() {
  const [rootPartition, setRootPartition] = useState<PartitionData>({
    id: 'root',
    color: generateRandomColor(),
    size: 100, // Ensure root partition has a size
  });

  return (
    <div className="w-screen h-screen overflow-hidden">
      <Partition
        data={rootPartition}
        onUpdate={setRootPartition}
      />
    </div>
  );
}

export default App;
