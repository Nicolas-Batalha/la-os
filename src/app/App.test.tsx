import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { MemoryRepo } from '../data/memoryRepo'
import { App } from './App'

test('signed out, an app screen goes to the sign-in page', async () => {
  render(<App repo={new MemoryRepo()} initialPath="/metas" />)
  expect(await screen.findByRole('heading', { name: /O dinheiro de vocês dois/ })).toBeInTheDocument()
})

test('signed out, the address of the site shows the laço home page', async () => {
  render(<App repo={new MemoryRepo()} initialPath="/" />)
  expect(await screen.findByRole('heading', { level: 1, name: 'A vida a dois, organizada com carinho.' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Tudo o que o casal precisa' })).toBeInTheDocument()
  // Only what the app does today: no promises of features that do not exist, no price.
  expect(screen.queryByText(/calendário menstrual|chat|localização|\/mês/i)).toBeNull()
})

test('home page "Entrar" opens sign-in; "Criar nosso espaço" opens sign-up', async () => {
  const { unmount } = render(<App repo={new MemoryRepo()} initialPath="/" />)
  await userEvent.click(await screen.findByRole('link', { name: 'Entrar' }))
  expect(await screen.findByRole('radio', { name: 'Entrar' })).toBeChecked()
  unmount()
  render(<App repo={new MemoryRepo()} initialPath="/" />)
  await userEvent.click((await screen.findAllByRole('link', { name: 'Criar nosso espaço' }))[0])
  expect(await screen.findByRole('radio', { name: 'Criar conta' })).toBeChecked()
})

test('joining with an unknown code shows a clear error', async () => {
  const repo = new MemoryRepo()
  await repo.signUp('a@x.com', 'secret1')
  render(<App repo={repo} initialPath="/" />)
  await userEvent.click(await screen.findByRole('radio', { name: 'Tenho um código' }))
  await userEvent.type(screen.getByLabelText('Seu nome'), 'Bia')
  await userEvent.type(screen.getByLabelText('Código de convite'), 'zzzzzz')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar no espaço' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Código não encontrado. Confira com seu par.')
})

test('creating a couple opens the app', async () => {
  const repo = new MemoryRepo()
  await repo.signUp('a@x.com', 'secret1')
  render(<App repo={repo} initialPath="/" />)
  await userEvent.type(await screen.findByLabelText('Seu nome'), 'Ana')
  await userEvent.type(screen.getByLabelText('Nome do espaço'), 'Nós')
  await userEvent.click(screen.getByRole('button', { name: 'Criar espaço' }))
  expect(await screen.findByRole('navigation', { name: 'Principal' })).toBeInTheDocument()
})

test('the main navigation also reaches Precisamos, Histórico and Ajustes, with one add button', async () => {
  const repo = new MemoryRepo()
  await repo.signUp('a@x.com', 'secret1')
  render(<App repo={repo} initialPath="/" />)
  await userEvent.type(await screen.findByLabelText('Seu nome'), 'Ana')
  await userEvent.type(screen.getByLabelText('Nome do espaço'), 'Nós')
  await userEvent.click(screen.getByRole('button', { name: 'Criar espaço' }))
  const nav = await screen.findByRole('navigation', { name: 'Principal' })
  for (const name of ['Início', 'Metas', 'Gastos', 'Mês', 'Precisamos', 'Histórico', 'Ajustes']) {
    expect(within(nav).getByRole('link', { name })).toBeInTheDocument()
  }
  expect(screen.getAllByRole('button', { name: 'Nova movimentação' })).toHaveLength(1)
})
