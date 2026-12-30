import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL('/login', request.url))
  response.cookies.set({
    name: 'token',
    value: '',
    maxAge: 0,
    path: '/',
  })
  return response
}
