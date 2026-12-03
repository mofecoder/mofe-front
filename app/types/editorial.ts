export interface Editorial {
  slug: string
  position: string
  name: string
  editorial: string
}

export interface Editorials {
  editorialUrl: string | null
  editorials: Editorial[]
}
