export interface Suggestion { name: string; reason: string; min: number; likely: number; max: number }

export async function decompose(text: string, deliverable: string): Promise<{ modules: Suggestion[] }> {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/decompose`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, deliverable }),
  });
  if (!response.ok) throw new Error('AI breakdown is unavailable. Enter the hours yourself.');
  return response.json();
}
