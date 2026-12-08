// Merge sort: split in half, sort each half, merge. O(n log n) in every case.
// It is stable because on a tie the item from the left half is taken first.
export function mergeSort(items, compare) {
  if (items.length <= 1) return [...items];

  const middle = Math.floor(items.length / 2);
  const left = mergeSort(items.slice(0, middle), compare);
  const right = mergeSort(items.slice(middle), compare);

  const merged = [];
  let l = 0;
  let r = 0;
  while (l < left.length && r < right.length) {
    if (compare(right[r], left[l]) < 0) {
      merged.push(right[r]);
      r += 1;
    } else {
      merged.push(left[l]);
      l += 1;
    }
  }
  return merged.concat(left.slice(l), right.slice(r));
}
