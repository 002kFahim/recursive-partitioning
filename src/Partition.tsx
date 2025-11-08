import React, { useState, useRef, useCallback, useEffect } from "react";
import { generateRandomColor, generateId } from "./utils";

export interface PartitionData {
  id: string;
  color: string;
  direction?: "horizontal" | "vertical";
  children?: PartitionData[];
  size?: number;
}

interface PartitionProps {
  data: PartitionData;
  onUpdate: (newData: PartitionData) => void;
  onRemove?: () => void;
  canRemove?: boolean;
}

const formatPercentageDisplay = (percentage: number): string => {
  const rounded = Math.round(percentage);

  // Show fractions for snap points
  if (rounded === 25) return "1/4";
  if (rounded === 50) return "1/2";
  if (rounded === 75) return "3/4";

  // Show percentage for other values
  return `${rounded}%`;
};

export const Partition: React.FC<PartitionProps> = ({
  data,
  onUpdate,
  onRemove,
  canRemove = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragInfo, setDragInfo] = useState<{
    childIndex: number;
    startPosition: { x: number; y: number };
    startSize: number;
    mousePosition: { x: number; y: number };
    percentage: number;
  } | null>(null);
  const partitionRef = useRef<HTMLDivElement>(null);

  // Clean up event listeners when component unmounts or dragging stops
  useEffect(() => {
    return () => {
      if (isDragging) {
        setIsDragging(false);
        setDragInfo(null);
      }
    };
  }, [isDragging]);

  // Force layout recalculation when partition data changes
  useEffect(() => {
    if (partitionRef.current && data.children) {
      // Force a reflow to ensure the layout updates immediately
      partitionRef.current.offsetHeight;
    }
  }, [data.children]);

  const handleSplit = useCallback(
    (direction: "horizontal" | "vertical") => {
      const newChild1: PartitionData = {
        id: data.id,
        color: data.color,
        size: 50,
      };

      const newChild2: PartitionData = {
        id: generateId(),
        color: generateRandomColor(),
        size: 50,
      };

      const updatedData: PartitionData = {
        ...data,
        direction,
        children: [newChild1, newChild2],
      };

      onUpdate(updatedData);
    },
    [data, onUpdate]
  );

  const handleChildUpdate = useCallback(
    (index: number, newChildData: PartitionData) => {
      if (!data.children) return;

      const newChildren = [...data.children];
      newChildren[index] = newChildData;

      onUpdate({
        ...data,
        children: newChildren,
      });
    },
    [data, onUpdate]
  );

  const handleChildRemove = useCallback(
    (index: number) => {
      if (!data.children || data.children.length <= 1) return;

      const newChildren = data.children.filter((_, i) => i !== index);

      // If only one child remains, flatten the structure
      if (newChildren.length === 1) {
        onUpdate(newChildren[0]);
      } else {
        // Redistribute sizes equally among remaining children
        const remainingSize = 100;
        const sizePerChild = remainingSize / newChildren.length;
        const redistributedChildren = newChildren.map((child, childIndex) => ({
          ...child,
          size: sizePerChild,
          // Force React to re-render by updating a timestamp or ensuring unique identity
          id: child.id, // Ensure ID is preserved
        }));

        // Ensure the total adds up to 100%
        const totalSize = redistributedChildren.reduce((sum, child) => sum + (child.size || 0), 0);
        if (Math.abs(totalSize - 100) > 0.01) {
          // Adjust the last child to make total exactly 100%
          const lastChild = redistributedChildren[redistributedChildren.length - 1];
          lastChild.size = (lastChild.size || 0) + (100 - totalSize);
        }

        onUpdate({
          ...data,
          children: redistributedChildren,
        });
      }
    },
    [data, onUpdate]
  );

  const snapToPosition = (percentage: number): number => {
    const snapPoints = [25, 50, 75];
    const threshold = 2;

    // Find the closest snap point within threshold
    let closestSnapPoint = null;
    let closestDistance = Infinity;

    for (const snapPoint of snapPoints) {
      const distance = Math.abs(percentage - snapPoint);
      if (distance < threshold && distance < closestDistance) {
        closestSnapPoint = snapPoint;
        closestDistance = distance;
      }
    }

    // If we found a snap point, use it; otherwise clamp the percentage
    const result =
      closestSnapPoint !== null
        ? closestSnapPoint
        : Math.max(10, Math.min(90, percentage));

    return result;
  };

  const clampPercentage = (percentage: number): number => {
    return Math.max(10, Math.min(90, percentage));
  };

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, childIndex: number) => {
      if (!data.children || childIndex >= data.children.length - 1) return;

      e.preventDefault();
      e.stopPropagation();

      const rect = partitionRef.current?.getBoundingClientRect();
      if (!rect) return;

      const startSize = data.children[childIndex].size || 50;

      setIsDragging(true);
      setDragInfo({
        childIndex,
        startPosition: { x: e.clientX, y: e.clientY },
        startSize,
        mousePosition: { x: e.clientX, y: e.clientY },
        percentage: startSize,
      });

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!partitionRef.current || !data.children) return;

        const currentRect = partitionRef.current.getBoundingClientRect();
        let newPercentage: number;

        if (data.direction === "horizontal") {
          const deltaY = moveEvent.clientY - e.clientY;
          const totalHeight = currentRect.height;
          const deltaPercentage = (deltaY / totalHeight) * 100;
          newPercentage = startSize + deltaPercentage;
        } else {
          const deltaX = moveEvent.clientX - e.clientX;
          const totalWidth = currentRect.width;
          const deltaPercentage = (deltaX / totalWidth) * 100;
          newPercentage = startSize + deltaPercentage;
        }

        // Clamp percentage during dragging
        const clampedPercentage = clampPercentage(newPercentage);

        // Apply snapping during dragging for visual feedback
        const snappedPercentage = snapToPosition(clampedPercentage);

        // Update drag info for live display
        setDragInfo((prev) =>
          prev
            ? {
                ...prev,
                mousePosition: { x: moveEvent.clientX, y: moveEvent.clientY },
                percentage: snappedPercentage,
              }
            : null
        );

        // Update the partition sizes with snapped values
        const newChildren = [...data.children];
        newChildren[childIndex] = {
          ...newChildren[childIndex],
          size: snappedPercentage,
        };
        newChildren[childIndex + 1] = {
          ...newChildren[childIndex + 1],
          size: 100 - snappedPercentage,
        };

        onUpdate({
          ...data,
          children: newChildren,
        });
      };

      const handleMouseUp = () => {
        // Remove event listeners
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);

        // Clear drag state
        setIsDragging(false);
        setDragInfo(null);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [data, onUpdate, snapToPosition, clampPercentage]
  );

  // If this partition has children, render them
  if (data.children && data.children.length > 0) {
    return (
      <>
        <div
          ref={partitionRef}
          className={`relative w-full h-full flex ${
            data.direction === "horizontal" ? "flex-col" : "flex-row"
          }`}
        >
          {data.children.map((child, index) => (
            <React.Fragment key={child.id}>
              <div
                className="relative"
                style={{
                  [data.direction === "horizontal"
                    ? "height"
                    : "width"]: `${child.size || 50}%`,
                  [data.direction === "horizontal" ? "width" : "height"]:
                    "100%",
                }}
              >
                <Partition
                  data={child}
                  onUpdate={(newChildData) =>
                    handleChildUpdate(index, newChildData)
                  }
                  onRemove={() => handleChildRemove(index)}
                  canRemove={data.children!.length > 1}
                />
              </div>

              {/* Resize handle */}
              {index < (data.children?.length ?? 0) - 1 && (
                <div
                  className={`bg-black hover:bg-gray-700 transition-colors ${
                    isDragging ? "bg-red-500" : ""
                  } ${
                    data.direction === "horizontal"
                      ? "cursor-row-resize h-1 w-full"
                      : "cursor-col-resize w-1 h-full"
                  }`}
                  onMouseDown={(e) => handleMouseDown(e, index)}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Live percentage display during dragging */}
        {isDragging && dragInfo && (
          <div
            className="fixed z-50 bg-black text-white px-2 py-1 rounded text-sm font-mono pointer-events-none"
            style={{
              left: dragInfo.mousePosition.x + 10,
              top: dragInfo.mousePosition.y - 30,
            }}
          >
            {formatPercentageDisplay(dragInfo.percentage)}
          </div>
        )}
      </>
    );
  }

  // Leaf partition - render the colored panel with buttons
  return (
    <div
      className="relative w-full h-full flex items-center justify-center"
      style={{ backgroundColor: data.color }}
    >
      <div className="flex">
        <button
          onClick={() => handleSplit("vertical")}
          className="bg-white text-black border border-black px-3 py-1 text-sm font-medium hover:bg-gray-200 transition-colors"
        >
          v
        </button>
        <button
          onClick={() => handleSplit("horizontal")}
          className="bg-white text-black border border-black px-3 py-1 text-sm font-medium hover:bg-gray-200 transition-colors"
        >
          h
        </button>
        {canRemove && onRemove && (
          <button
            onClick={onRemove}
            className="bg-white text-black border border-black px-3 py-1 text-sm font-medium hover:bg-gray-200 transition-colors"
          >
            -
          </button>
        )}
      </div>
    </div>
  );
};
