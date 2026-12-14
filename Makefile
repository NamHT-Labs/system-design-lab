.PHONY: install dev dev-web dev-api build test test-api test-web lint lint-fix format typecheck db-migrate db-validate db-seed db-codegen verify

install:
	corepack yarn install --immutable

dev: dev-web

dev-web:
	corepack yarn dev:web

dev-api:
	corepack yarn dev:api

build:
	corepack yarn build

test:
	corepack yarn test

test-api:
	corepack yarn test:api

test-web:
	corepack yarn test:web

lint:
	corepack yarn lint

lint-fix:
	corepack yarn lint:fix

format:
	corepack yarn format

typecheck:
	corepack yarn typecheck

db-migrate:
	corepack yarn db:migrate

db-validate:
	corepack yarn db:validate

db-seed:
	corepack yarn db:seed

db-codegen:
	corepack yarn db:codegen

verify: lint build typecheck test
