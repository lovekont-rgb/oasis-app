export interface PromptLibraryItem {
  id: number
  title: string
  category: string
  model: string | null
  content: string
  image_url: string | null
  tags: string[] | null
  likes: number
  collects: number
  category_id: number | null
}

export interface PromptCategory {
  id: number
  name: string
  parent_id: number | null
  sort_order: number | null
}