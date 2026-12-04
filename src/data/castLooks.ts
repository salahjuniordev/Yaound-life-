export interface CastLook {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  headwear?: string;
}

export const CAST_LOOKS: Record<string, CastLook> = {
  michel: { shirt: '#f2a71b', pants: '#2b3450', skin: '#5b3a29', hair: '#1c1c1c' },
  sandra: { shirt: '#2e57c4', pants: '#2f333c', skin: '#7a4a2f', hair: '#1c1c1c' },
  pauline: { shirt: '#21857c', pants: '#21857c', skin: '#8d5a3a', hair: '#1c1c1c', headwear: '#21857c' },
  serge: { shirt: '#7d2e4d', pants: '#33363c', skin: '#6b4327', hair: '#1c1c1c' },
  esther: { shirt: '#2e51d6', pants: '#2e51d6', skin: '#5b3a29', hair: '#1c1c1c' },
  jean_claude: { shirt: '#7d2434', pants: '#565c66', skin: '#6b4327', hair: '#9a9a94' },
};

export const NPC_LOOKS: Record<string, CastLook> = {
  mama_ada: { shirt: '#d94f6b', pants: '#3a2f28', skin: '#5b3a29', hair: '#1c1c1c', headwear: '#d94f6b' },
  papa_ngassa: { shirt: '#2b2b2b', pants: '#5c6b73', skin: '#6b4327', hair: '#1c1c1c' },
  brandon: { shirt: '#f2b134', pants: '#2c3e50', skin: '#7a4a2f', hair: '#1c1c1c' },
  sandra: { shirt: '#2e57c4', pants: '#2f333c', skin: '#7a4a2f', hair: '#1c1c1c' },
  mr_fotso: { shirt: '#e8e2d4', pants: '#2c3e50', skin: '#4a2e20', hair: '#9a9a94' },
  sister_grace: { shirt: '#f7f2e8', pants: '#2f333c', skin: '#8d5a3a', hair: '#1c1c1c', headwear: '#f7f2e8' },
  coach_jules: { shirt: '#2fa05a', pants: '#2b2b2b', skin: '#5b3a29', hair: '#1c1c1c' },
  uncle_baba: { shirt: '#8e44ad', pants: '#33363c', skin: '#6b4327', hair: '#9a9a94' },
  manager_njoya: { shirt: '#2f6fe0', pants: '#565c66', skin: '#7a4a2f', hair: '#1c1c1c' },
  auntie_miranda: { shirt: '#f2b134', pants: '#6d4c41', skin: '#8d5a3a', hair: '#1c1c1c', headwear: '#f2b134' },
  david_hustler: { shirt: '#e0532f', pants: '#2c3e50', skin: '#5b3a29', hair: '#1c1c1c' },
  michel: { shirt: '#f2a71b', pants: '#2b3450', skin: '#5b3a29', hair: '#1c1c1c' },
  pauline: { shirt: '#21857c', pants: '#21857c', skin: '#8d5a3a', hair: '#1c1c1c', headwear: '#21857c' },
  serge: { shirt: '#7d2e4d', pants: '#33363c', skin: '#6b4327', hair: '#1c1c1c' },
  esther: { shirt: '#2e51d6', pants: '#2e51d6', skin: '#5b3a29', hair: '#1c1c1c' },
  jean_claude: { shirt: '#7d2434', pants: '#565c66', skin: '#6b4327', hair: '#9a9a94' },
  clarisse: { shirt: '#d94f6b', pants: '#2a7d7b', skin: '#7a4a2f', hair: '#1c1c1c' },
  mireille: { shirt: '#21857c', pants: '#21857c', skin: '#8d5a3a', hair: '#1c1c1c' },
  tsala: { shirt: '#7d2e4d', pants: '#33363c', skin: '#6b4327', hair: '#1c1c1c' },
};

export const CAST_NPC_IDS = Object.keys(CAST_LOOKS);

export const CAST_REFERENCE_IMAGES: Record<string, string> = {
  michel: 'michel_moto_taxi_driver.png',
  sandra: 'sandra_graduate_applicant.png',
  pauline: 'pauline_nurse.png',
  serge: 'serge_musician.png',
  esther: 'esther_footballer.png',
  jean_claude: 'jean_claude_teacher_parent.png',
};
