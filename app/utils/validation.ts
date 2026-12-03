export const checkPasswordFormat = (v: string) => {
  const regex = [
    /[a-z]/g,
    /[A-Z]/g,
    /\d/g,
    /[!"#$%&'()*+,\-./:;<=>?@\\[\]^_`{}|~]/g
  ]
  return (
    regex
      .map((r) => (r.test(v) ? 1 : 0))
      .reduce((a, b) => a + b, 0 as number) >= 3 ||
      '英小文字、英大文字、数字、記号のうち3つ以上が含まれている必要があります。'
  )
}

export const passwordRules = [
  (v: string) => !!v || 'このフィールドは必須です。',
  (v: string) =>
    !v ||
    /^[a-zA-Z0-9!"#$%&'()*+,\-./:;<=>?@\\[\]^_`{}|~]+$/.test(v) ||
    'パスワードの形式が無効です。',
  (v: string) =>
    !v ||
    (v.length >= 8 && v.length <= 128) ||
    'パスワードが短すぎるか長過ぎます。',
  (v: string) => !v || checkPasswordFormat(v)
]
